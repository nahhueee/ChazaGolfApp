import { AfterViewChecked, Component, ElementRef, EventEmitter, HostListener, Input, OnChanges, OnInit, Output, SimpleChanges, ViewChild } from '@angular/core';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { FORMS_IMPORTS } from '../../../../imports/forms.import';
import { OrdenIngreso } from '../../../../models/OrdenIngreso';
import { TableModule } from 'primeng/table';
import { NotificacionesService } from '../../../../services/notificaciones.service';
import { FormBuilder, FormGroup, FormArray, FormControl, AbstractControl, ValidatorFn, ValidationErrors, Validators } from '@angular/forms';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { OrdenIngresoService } from '../../../../services/orden-ingreso.service';
import { DetalleRecepcion, Recepcion } from '../../../../models/Recepcion';
import { UsuariosService } from '../../../../services/usuarios.service';
import { ProductoOrden, ProductoOrdenBaja } from '../../../../models/ProductoOrden';
import { TooltipModule } from 'primeng/tooltip';
import { TALLES_ESTANDAR } from '../../ventas/models/venta.constants';
import { MiscService } from '../../../../services/misc.service';
import { LineasTalle } from '../../../../models/Producto';

@Component({
  selector: 'app-add-ingreso',
  standalone: true,
  imports: [
    ...FORMS_IMPORTS,
    Button,
    Dialog,
    TableModule,
    TooltipModule,
    ConfirmDialogModule
  ],
  providers: [ConfirmationService],
  templateUrl: './add-ingreso.component.html',
  styleUrls: ['./add-ingreso.component.scss']
})
export class AddIngresoComponent implements OnInit, AfterViewChecked {
  @Input() visible = false;
  @Output() cerrar = new EventEmitter<boolean>();

  productos: ProductoOrden[] = [];
  idOrden:number = 0;
  lineasTalles: LineasTalle[] = [];

  // Escaner de codigo de barras (el lector USB escribe como un teclado y termina con Enter)
  @ViewChild('inputEscaner') inputEscaner?: ElementRef<HTMLInputElement>;
  @ViewChild('tabla', { read: ElementRef }) tabla?: ElementRef<HTMLElement>;
  escaner = new FormControl('');
  totalEscaneado = 0;
  filaResaltada: number | null = null;
  feedback: { tipo: 'ok' | 'warn' | 'error' | ''; texto: string } = { tipo: '', texto: '' };
  private mapaCodigos = new Map<string, { rowIndex: number; key: string }>();
  private altoHeader = 0;
  private audioCtx?: AudioContext;
  private temporizadorResalte?: ReturnType<typeof setTimeout>;

  @Input()
  set _productosRecepcionar(value: OrdenIngreso | null | undefined) {
    if (!value?.productos) return;
    this.idOrden = value.id!;

    const productosClon = JSON.parse(JSON.stringify(value.productos));
    this.productos = productosClon
    .filter(prod => prod.fechaBaja == null)
    .filter(prod => this.talles.some((_, i) => (prod[this.getKeyByIndex(i)] || 0) > 0))
    // Filas contiguas por idLineaTalle: lo requiere rowGroupMode/groupRowsBy de PrimeNG.
    // .filter() ya devuelve un array nuevo, así que ordenar in-place acá es seguro.
    .sort((a: ProductoOrden, b: ProductoOrden) => (a.idLineaTalle ?? 0) - (b.idLineaTalle ?? 0));

    this.productos.forEach(p => {
      p._original = {};

      this.talles.forEach((_, i) => {
        const key = this.getKeyByIndex(i);
        p._original![key] = p[key]!;
      });
    });
    this.inicializarForm();
    this.armarMapaCodigos();

  }
  talles = TALLES_ESTANDAR;
  form!: FormArray;

  constructor(
    private fb: FormBuilder,
    private Notificaciones:NotificacionesService,
    private confirmationService: ConfirmationService,
    private ordenIngresoService:OrdenIngresoService,
    private usuarioService:UsuariosService,
    private miscService:MiscService
  ) {}

  ngOnInit() {
    this.miscService.ObtenerLineasTalle(true).subscribe(data => this.lineasTalles = data);
  }

  // Talles reales (en el mismo orden posicional que t1..t10) de la línea de talle del producto.
  // Se usa en el groupheader de la tabla para mostrar el talle real de cada columna.
  ObtenerTallesDeLinea(idLineaTalle?: number): string[] {
    return this.lineasTalles.find(l => l.id === idLineaTalle)?.talles ?? [];
  }

  inicializarForm(){
    this.form = this.fb.array(
      this.productos.map(prod => {

        const grupo: any = {};

        this.talles.forEach((_, i) => {
          const key = this.getKeyByIndex(i);
          const valor = prod[key] ?? 0;

          grupo[key] = new FormControl(
            { value: 0, disabled: valor === null || valor === 0 }, 
            [this.maxValidator(valor)] 
          );
        });

        // Control de observación — obligatorio si noRecepcionar está activo
        grupo['obs'] = new FormControl(
          { value: prod.obsBaja ?? '', disabled: !prod.noRecepcionar },
          [this.obsRequeridaValidator(prod)]
        );

        return this.fb.group(grupo);
      })
    );
  }
  
  obsRequeridaValidator(prod: any): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      if (prod.noRecepcionar && !control.value?.trim()) {
        return { obsRequerida: true };
      }
      return null;
    };
  }

  maxValidator(max: number): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = control.value;

      if (value == null || value === '') return null;
      if (value > max) return { max: true };
      if (value < 0) return { min: true };

      return null;
    };
  }

  getObsControl(rowIndex: number): FormControl {
    return (this.form.at(rowIndex) as FormGroup).get('obs') as FormControl;
  }
  getKeyByIndex(i: number): string {
    return 't' + (i + 1);
  }
  getControl(rowIndex: number, i: number): FormControl {
    return this.form.at(rowIndex).get(this.getKeyByIndex(i)) as FormControl;
  }
  getTotal(rowIndex: number): number {
    const group = this.form?.at(rowIndex);

    if (!group) return 0;

    return this.talles.reduce((acc, _, i) => {
      const key = this.getKeyByIndex(i);
      return acc + (group.get(key)?.value || 0);
    }, 0);
  }
  getCantidadPendiente(prod: any): number {
    return this.talles.reduce((acc, _, i) => {
      const key = this.getKeyByIndex(i);
      return acc + (prod[key] || 0);
    }, 0);
  }

  selectAll(event: any) {
    event.target.select();
  }

  onBlur(rowIndex: number, i: number) {
    const prod = this.productos[rowIndex];
    const group = this.form.at(rowIndex);

    const key = this.getKeyByIndex(i);
    const control = group.get(key);

    const value = control?.value;
    const max = prod[key] ?? 0;

    if (value == null || value === '') {
      control?.setValue(0);
      return;
    }

    if (value > max) {
      control?.setValue(max);
      this.Notificaciones.Warn(
        `El talle ${this.talles[i]} no puede superar ${max}`
      );
    }
  }

  NoRecepcionar(prod: any, rowIndex: number) {
    prod.noRecepcionar = !prod.noRecepcionar;

    const obsCtrl = (this.form.at(rowIndex) as FormGroup).get('obs');

    if (prod.noRecepcionar) {
      obsCtrl?.enable();
      obsCtrl?.markAsTouched(); // muestra error de inmediato si queda vacío
    } else {
      obsCtrl?.disable();
      obsCtrl?.reset('');
    }

    obsCtrl?.updateValueAndValidity();
  }
  
  LlenarCampos(rowIndex: number) {
    const prod = this.productos[rowIndex];
    const group = this.form.at(rowIndex) as FormGroup;

    this.talles.forEach((_, i) => {
      const key = this.getKeyByIndex(i);
      const valor = prod[key] ?? 0;
      const control = group.get(key);

      if (control && valor > 0) {
        control.setValue(valor);
      }
    });
  }

  //#region ESCANER DE CODIGO DE BARRAS
  // codigo de barras -> fila del producto y talle (t1..t10) dentro de esta recepcion.
  // codigosBarra ya viene en la orden (misma data que usan las etiquetas); posicion es 1..10.
  private armarMapaCodigos() {
    this.mapaCodigos.clear();
    this.totalEscaneado = 0;
    this.feedback = { tipo: '', texto: '' };

    this.productos.forEach((prod, rowIndex) => {
      ((prod.codigosBarra as any[]) ?? []).forEach(item => {
        if (item?.codigo_barra) {
          this.mapaCodigos.set(String(item.codigo_barra).trim(), { rowIndex, key: `t${item.posicion}` });
        }
      });
    });
  }

  EnfocarEscaner() {
    setTimeout(() => this.inputEscaner?.nativeElement.focus(), 0);
  }

  // Si llega tecleo suelto (ej. el lector dispara despues de tocar un boton) y el foco no esta
  // en un campo editable, lo mandamos al escaner para no perder el primer caracter del codigo.
  @HostListener('document:keydown', ['$event'])
  CapturarTecleo(e: KeyboardEvent) {
    if (!this.visible) return;

    const destino = e.target as HTMLElement | null;
    const tag = destino?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || destino?.isContentEditable) return;
    if (e.ctrlKey || e.altKey || e.metaKey || e.key.length !== 1) return;
    if (document.querySelector('.p-confirmdialog')) return; // confirmacion de guardado abierta

    this.inputEscaner?.nativeElement.focus();
  }

  Escanear(event?: Event) {
    event?.preventDefault();

    const codigo = (this.escaner.value ?? '').toString().trim();
    this.escaner.setValue('');
    if (!codigo) return;

    const destino = this.mapaCodigos.get(codigo);
    if (!destino) {
      this.MostrarEscaneo('error', `El código ${codigo} no corresponde a esta orden o ya no tiene pendiente`);
      return;
    }

    const prod = this.productos[destino.rowIndex];
    const idxTalle = parseInt(destino.key.replace('t', ''), 10) - 1;
    const talle = this.ObtenerTallesDeLinea(prod.idLineaTalle)[idxTalle] ?? destino.key;
    const nombre = `${prod.nomProducto} ${prod.color} · ${talle}`;
    const pendiente = (prod as any)[destino.key] ?? 0;

    if (prod.noRecepcionar) {
      this.MostrarEscaneo('warn', `${nombre}: está marcado como "No recepcionar"`);
      this.ResaltarFila(destino.rowIndex);
      return;
    }

    if (pendiente <= 0) {
      this.MostrarEscaneo('warn', `${nombre}: no tiene pendiente en esta orden`);
      this.ResaltarFila(destino.rowIndex);
      return;
    }

    const control = this.getControl(destino.rowIndex, idxTalle);
    const actual = control.value || 0;

    // Mismo tope que onBlur: no se recepciona mas de lo pendiente
    if (actual >= pendiente) {
      this.MostrarEscaneo('warn', `${nombre}: ya se recepcionó todo lo pendiente (${pendiente})`);
      this.ResaltarFila(destino.rowIndex);
      return;
    }

    control.setValue(actual + 1);
    control.markAsDirty();
    this.totalEscaneado++;
    this.MostrarEscaneo('ok', `${nombre} (${actual + 1}/${pendiente})`);
    this.ResaltarFila(destino.rowIndex);
  }

  private MostrarEscaneo(tipo: 'ok' | 'warn' | 'error', texto: string) {
    this.feedback = { tipo, texto };
    this.Beep(tipo === 'ok');
  }

  // Resalta la fila escaneada un instante y la trae a la vista (queda debajo del header fijo
  // gracias al scroll-margin-top del css).
  private ResaltarFila(rowIndex: number) {
    this.filaResaltada = rowIndex;
    document.getElementById('fila-prod-' + rowIndex)?.scrollIntoView({ block: 'nearest' });

    clearTimeout(this.temporizadorResalte);
    this.temporizadorResalte = setTimeout(() => (this.filaResaltada = null), 800);
  }

  // Beep corto: agudo si se sumo, grave si hay algo que revisar. Sin archivos de audio.
  private Beep(ok: boolean) {
    try {
      this.audioCtx = this.audioCtx ?? new AudioContext();
      const osc = this.audioCtx.createOscillator();
      const ganancia = this.audioCtx.createGain();
      osc.type = ok ? 'sine' : 'square';
      osc.frequency.value = ok ? 880 : 220;
      ganancia.gain.value = 0.08;
      osc.connect(ganancia);
      ganancia.connect(this.audioCtx.destination);
      osc.start();
      osc.stop(this.audioCtx.currentTime + (ok ? 0.08 : 0.25));
    } catch { /* sin audio: no pasa nada */ }
  }
  //#endregion

  // Mide el alto del header de la tabla para que el subheader de talles se pegue justo debajo
  ngAfterViewChecked() {
    const thead = this.tabla?.nativeElement.querySelector('thead') as HTMLElement | null;
    const alto = thead?.offsetHeight ?? 0;
    if (alto && alto !== this.altoHeader) {
      this.altoHeader = alto;
      this.tabla!.nativeElement.style.setProperty('--alto-header', alto + 'px');
    }
  }

  Guardar() {
    this.confirmationService.confirm({
      key: 'confirmarDialog',
      message: '¿Confirmas el ingreso o la no recepción de los productos?',
      header: 'Confirmación',
      closable: true,
      closeOnEscape: true,
      icon: 'pi pi-exclamation-triangle',
      rejectButtonProps: {
        label: 'Cancelar',
        severity: 'secondary',
        outlined: true,
      },
      acceptButtonProps: {
        label: 'Aceptar',
      },
      accept: () => {
        const recepcion = new Recepcion();
        recepcion.idOrden = this.idOrden;
        recepcion.fecha = new Date();
        recepcion.usuario = this.usuarioService.GetUsuarioSesion()!;
        recepcion.detalles = [];
        recepcion.bajas = [];

        this.form.controls.forEach((group, rowIndex) => {
          const prod = this.productos[rowIndex];
          if (prod.noRecepcionar){
            const baja: ProductoOrdenBaja = {
              id: 0,
              idProducto: prod.idProducto,
              idLineaTalle: prod.idLineaTalle,
              ...Object.fromEntries(
                Object.entries(prod._original!)
                  .filter(([key]) => key.match(/^t\d+$/))
              ),
              talles: prod.tallesSeleccionados ?? '',
              obsBaja: this.getObsControl(rowIndex).value,
              usuarioBaja: recepcion.usuario,
            } as ProductoOrdenBaja;

            recepcion.bajas.push(baja);
           
          }else{
            this.talles.forEach((_, i) => {
              const key = this.getKeyByIndex(i);
              const ingreso = group.get(key)?.value;

              if (ingreso && ingreso > 0) {
                const detalle = new DetalleRecepcion({
                  idProducto: prod.idProducto,
                  idLineaTalle: prod.idLineaTalle,
                  cantidad: ingreso,
                  original: prod[key] ?? 0,
                  talle: key, 
                });

                recepcion.detalles.push(detalle);
              }
            });
          }
        });
        this.ordenIngresoService.AgregarRecepcion(recepcion)
        .subscribe(response => {
          if(response=='OK'){
            this.Notificaciones.Success("Recepción creada correctamente");
            this.cerrar.emit(true);
          }else{
            this.Notificaciones.Warn(response);
          }
        });
      },
      reject: () => {},
    });
  }

  Cerrar(){
    this.cerrar.emit(false);
  }
}
