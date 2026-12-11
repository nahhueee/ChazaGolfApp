import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Cliente } from '../../../../models/Cliente';
import { AbstractControl, FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import { NotificacionesService } from '../../../../services/notificaciones.service';
import { ClientesService } from '../../../../services/clientes.service';
import { CondicionesIva } from '../../../../models/CondicionesIva';
import { CategoriaCliente } from '../../../../models/CategoriaCliente';
import { FORMS_IMPORTS } from '../../../../imports/forms.import';
import { DireccionesService } from '../../../../services/direcciones.service';
import { MiscService } from '../../../../services/misc.service';
import { ActivatedRoute, Route, Router } from '@angular/router';
import { GlobalesService } from '../../../../services/globales.service';
import { EncabezadoSeccionComponent } from '../../../compartidos/encabezado-seccion/encabezado-seccion.component';

@Component({
  selector: 'app-addmod-clientes',
  standalone: true,
  imports: [
    ...FORMS_IMPORTS,
    EncabezadoSeccionComponent,
  ],
  templateUrl: './addmod-clientes.component.html',
  styleUrl: './addmod-clientes.component.scss',
})
export class AddModClientesComponent {
  @Output() cerrar = new EventEmitter<boolean>(); //True: si hay que actualizar, False: si no hay que actualizar
  @Input() set clienteEditar(value: Cliente | undefined) { //Cliente a editar
    if (value){
      this.cliente = value;
      this.CompletarCampos(value);
    } 
    else this.formulario.reset(); //Si no hay valores reiniciamos el formulario
  }

  formulario:FormGroup;
  cliente:Cliente;
  desdeRouting:boolean;
  decimal_mask: any;
  
  condicionesIVAReceptor: CondicionesIva[] = [];
  tiposDocumento = [
    { id: 80, descripcion: 'CUIT' },
    { id: 86, descripcion: 'CUIL' },
    { id: 96, descripcion: 'DNI' }
  ];

  tiposDocumentoFiltrados = [...this.tiposDocumento];

  condicionesPago = [
    {id: 1, descripcion: 'CONTADO'},
    {id: 2, descripcion: 'CUENTA CORRIENTE'},
    {id: 3, descripcion: 'PAGO DIGITAL'},
    {id: 4, descripcion: 'OTRO'},
  ];
  categorias: CategoriaCliente[] = [];
  // Lista 3.5 (id 3) se eliminó ago-2026 - confirmado sin clientes asignados antes de
  // sacarla (ver Diagnostico impacto Lista 3.5 - ago-2026.sql). No se reordenan los ids
  // de las demás listas.
  listasPrecio = [
    {id: 1, descripcion: 'CONSUMIDOR FINAL'},
    {id: 2, descripcion: 'LISTA 3'},
    {id: 4, descripcion: 'LISTA 4'},
    {id: 5, descripcion: 'LISTA 4.5'},
    {id: 6, descripcion: 'LISTA 5'},
  ];
  // Listas 4/4.5/5 (ids 4,5,6) son exclusivas de categoría Mayorista (id 2) - ver
  // FiltrarListasPrecio. Arranca en el subconjunto Minorista (CONSUMIDOR FINAL +
  // LISTA 3) porque la categoría del formulario todavía no tiene valor elegido
  // (HANDOFF-2 Parte B: evita repetir el caso de un cliente RI con Lista 5 pero
  // categoría Minorista, que facturó sin el +21% en silencio).
  listasPrecioFiltradas = this.listasPrecio.filter(l => l.id === 1 || l.id === 2);

  provincias : any[] = [];
  provinciasFiltrado : any[] = [];
  ciudades: any[] = [];
  calles: any[] = [];

  private cuitcuilPattern: any = /^[2037][0-9]{9}[0-9]$/;
  private dniPattern = /^[0-9]{7,8}$/;
  private emailPattern: any = /^(([^<>()[\]\\.,;:\s@\"]+(\.[^<>()[\]\\.,;:\s@\"]+)*)|(\".+\"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;

  constructor(
    private Notificaciones: NotificacionesService,
    private clientesService: ClientesService,
    private direccionesService: DireccionesService,
    private miscService:MiscService,
    private rutaActiva: ActivatedRoute,
    private router: Router,
    private globalesService:GlobalesService
  ) {
    this.formulario = new FormGroup({
      nombre: new FormControl('', [Validators.required]),
      
      telefono: new FormControl(''),
      celular: new FormControl(''),
      contacto: new FormControl(''),
      email: new FormControl('',[Validators.pattern(this.emailPattern)]),
      
      razonSocial: new FormControl(''),
      condIva: new FormControl([null]),
      tDocumento: new FormControl('', [Validators.required]),
      documento: new FormControl('', [Validators.required]),

      condPago: new FormControl([null]),
      categoria: new FormControl([null]),
      lista: new FormControl([null]),
      inicial: new FormControl("0"),
      diasVencimiento: new FormControl(0),

      calle: new FormControl(''),
      numero: new FormControl(''),
      ciudad: new FormControl(''),
      provincia: new FormControl(''),
      pais: new FormControl('Argentina'),
      codPostal: new FormControl(''),
    });
  }
  
  get documento() {
    return this.formulario.get('documento');
  }

  // get tiposDocumentoFiltrados() {
  //   if (this.formulario.get('tFactura')?.value == 1) {
  //     return this.tiposDocumento.filter(doc => doc.id === 80); // Solo CUIT
  //   }
  //   return this.tiposDocumento;
  // }

  get calleControl() {return this.formulario.get('calle');}
  get ciudadControl() {return this.formulario.get('ciudad');}
  get provinciaControl() {return this.formulario.get('provincia');}
  get nroControl() {return this.formulario.get('numero');}
  get codPostalControl() {return this.formulario.get('codPostal');}
  get condicionPagoControl() {return this.formulario.get('condPago')?.value;}

  actualizarEstadoInicial() {
    if (!this.formulario) return;

    const estaEditando = !!this.cliente && this.cliente.id > 0;
    const control = this.formulario.get('inicial');

    if (!estaEditando) {
      control?.enable({ emitEvent: false });
    } else {
      control?.disable({ emitEvent: false });
    }
  }
  ngOnInit(): void {
    this.formulario.get('condPago')?.valueChanges.subscribe(() => {
      this.actualizarEstadoInicial();
    });

    this.actualizarEstadoInicial(); 
    
    const path = this.rutaActiva.snapshot.routeConfig?.path;
    if(path === 'clientes/add'){
      this.desdeRouting = true;
    }

    this.ObtenerCondiciones();
    this.ObtenerCategoriasCliente();
    this.ObtenerProvincias();

    this.formulario.get('lista')?.setValue(this.listasPrecio[0]);
    this.formulario.get('condPago')?.setValue(this.condicionesPago[0]);
  
    //valida DNI o CUIT CUIL respectivamente
    this.formulario.get('tDocumento')?.valueChanges.subscribe(valor => {
      const docCtrl = this.formulario.get('documento');
      docCtrl?.clearValidators();
  
      if (valor.id === 96) { //DNI
        docCtrl?.setValidators([Validators.required, Validators.pattern(this.dniPattern)]);
      } else if (valor.id === 80 || valor.id === 86) { //CUIT CUIL
        docCtrl?.setValidators([Validators.required, Validators.pattern(this.cuitcuilPattern)]);
      }
  
      docCtrl?.updateValueAndValidity();
    });

  }

  ngAfterViewInit(){
    setTimeout(() => {
      //Configuracion para la mascara decimal Imask
      this.decimal_mask = {
        mask: Number,
        scale: 2,
        thousandsSeparator: '.',
        radix: ',',
        normalizeZeros: true,
        padFractionalZeros: true,
        lazy: false,
        signed: true
      }
    },0);
  }

  //#region VARIOS
  CompletarCampos(cliente){
    this.formulario.get('nombre')?.setValue(cliente.nombre);
    this.formulario.get('celular')?.setValue(cliente.celular);
    this.formulario.get('contacto')?.setValue(cliente.contacto);
    this.formulario.get('telefono')?.setValue(cliente.telefono);
    this.formulario.get('email')?.setValue(cliente.email);
    this.formulario.get('razonSocial')?.setValue(cliente.razonSocial);
    this.formulario.get('documento')?.setValue(cliente.documento);
    this.formulario.get('inicial')?.setValue(cliente.inicial.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
    this.formulario.get('diasVencimiento')?.setValue(cliente.diasVencimiento ?? 0);

    this.formulario.get('lista')?.setValue(this.listasPrecio.find(l => l.id == cliente.idListaPrecio));

    let condicionIva = this.condicionesIVAReceptor.find(c => c.id == cliente.idCondicionIva);
    if(condicionIva) this.formulario.get('condIva')?.setValue(condicionIva);

    let condicionPago = this.condicionesPago.find(c => c.id == cliente.idCondicionPago);
    if(condicionPago) this.formulario.get('condPago')?.setValue(condicionPago);

    let categoria = this.categorias.find(c => c.id == cliente.idCategoria);
    if(categoria) this.formulario.get('categoria')?.setValue(categoria);

    // Cliente ya guardado (HANDOFF-2 Parte B.2): si su lista actual no corresponde a
    // su categoría (ej. Minorista con Lista 5, caso real detectado), se incluye igual
    // en las opciones para que no desaparezca del select ni se pise al guardar. El
    // filtro estricto solo aplica al crear un cliente nuevo o cambiar de categoría a
    // mano (ver CambioCategoria).
    this.FiltrarListasPrecio(cliente.idCategoria, cliente.idListaPrecio);

    let tipoDocumento = this.tiposDocumento.find(c => c.id == cliente.idTipoDocumento);
    if(tipoDocumento) this.formulario.get('tDocumento')?.setValue(tipoDocumento);

    if(cliente.direcciones && cliente.direcciones.length>0){
      const direccion = cliente.direcciones[0];
      this.formulario.get('calle')?.setValue(direccion.calle);
      this.formulario.get('numero')?.setValue(direccion.numero);
      this.formulario.get('ciudad')?.setValue(direccion.localidad);
      this.formulario.get('provincia')?.setValue(direccion.provincia);
      this.formulario.get('codPostal')?.setValue(direccion.codPostal);
    }
  }
  campoInvalido(campo: string): boolean {
    const control = this.formulario.get(campo);
    return !!(control && control.invalid && control.dirty);
  }

  SelectContent(event: FocusEvent) {
    const input = event.target as HTMLInputElement;
    input.select();
  }

  CambioCategoria(){
    const idCategoria = this.formulario.get('categoria')?.value.id;

    if(idCategoria == 2){
      this.formulario.get('lista')?.setValue(this.listasPrecio[1]);
    }else{
      this.formulario.get('lista')?.setValue(this.listasPrecio[0]);
    }

    // Cambio manual de categoría (o alta nueva): filtro estricto, sin conservar
    // listas que ya no corresponden - a diferencia de CompletarCampos, acá no hay
    // combinación previa que preservar (ver FiltrarListasPrecio).
    this.FiltrarListasPrecio(idCategoria);
  }

  // Categoría Mayorista (id 2): habilita las 5 listas. Cualquier otra categoría
  // (Minorista) solo puede usar CONSUMIDOR FINAL (id 1) y LISTA 3 (id 2) - las
  // listas 4/4.5/5 (ids 4,5,6) son exclusivas de Mayorista (HANDOFF-2 Parte B).
  // idListaPrecioActual: si se pasa y no está permitida por idCategoria, se incluye
  // igual (ver CompletarCampos) para no perder la combinación ya guardada.
  FiltrarListasPrecio(idCategoria?: number, idListaPrecioActual?: number){
    const esMayorista = idCategoria == 2;
    let listas = esMayorista
      ? this.listasPrecio
      : this.listasPrecio.filter(l => l.id === 1 || l.id === 2);

    if (idListaPrecioActual != null && !listas.some(l => l.id === idListaPrecioActual)) {
      const listaActual = this.listasPrecio.find(l => l.id === idListaPrecioActual);
      if (listaActual) listas = [...listas, listaActual];
    }

    this.listasPrecioFiltradas = listas;
  }

  CambioCondicion() {
    const condIva = this.formulario.get('condIva')?.value.id;
    if (!condIva) return;

    // Consumidor Final
    if (condIva === 5) {

      this.tiposDocumentoFiltrados = this.tiposDocumento.filter(t =>
        [96].includes(t.id)
      );

      // Auto seleccionar DNI
      this.formulario.get('tDocumento')?.setValue(
        this.tiposDocumentoFiltrados[0]
      );

    } else {

      // Solo CUIT
      this.tiposDocumentoFiltrados = this.tiposDocumento.filter(t =>
        t.id === 80
      );

      // Auto seleccionar CUIT
      this.formulario.get('tDocumento')?.setValue(
        this.tiposDocumentoFiltrados[0]
      );
    }
  }

  ObtenerProvincias(){
    this.direccionesService.ObtenerProvincias()
      .subscribe(response => {
        this.provincias = response;
      });
  }

  ObtenerCondiciones(){
    this.miscService.ObtenerCondicionesIva()
      .subscribe(response => {
        this.condicionesIVAReceptor = response;
        this.formulario.get('condIva')?.setValue(this.condicionesIVAReceptor[0]);
        this.CambioCondicion();
      });
  }

  ObtenerCategoriasCliente(){
    this.miscService.ObtenerCategoriasCliente()
      .subscribe(response => {
        this.categorias = response;
        //Default MINORISTA (id 1) explicito por id, no por indice: el orden del combo es alfabetico, no coincide con el orden de ids.
        this.formulario.get('categoria')?.setValue(this.categorias.find(c => c.id === 1) ?? this.categorias[0]);
      });
  }

  //Ciudad y calle admiten texto libre (string) cuando no estan en el JSON; si se elige una sugerencia el valor es un objeto {id, nombre}.
  //Provincia siempre viene del listado, pero al editar se carga como string.
  private NombreDireccion(control: any): string {
    const val = control?.value;
    return (typeof val === 'string' ? val : val?.nombre ?? '').trim();
  }

  FiltrarProvincias(event: any) {
    const query = event.query.toLowerCase();
    this.provinciasFiltrado = this.provincias.filter(p => {
      const nombre = p.nombre!.toLowerCase();
      return nombre.includes(query);
    });
  }
  
  FiltrarCiudades(event: any) {
    const query = event.query.toLowerCase();

    if (query.length < 3 || !this.NombreDireccion(this.provinciaControl)) {
      this.ciudades = [];
      return;
    }

    this.direccionesService.ObtenerLocalidades(this.NombreDireccion(this.provinciaControl), query)
    .subscribe(response => {
      this.ciudades = response;
    });
  }

  FiltrarCalles(event: any) {
    const query = event.query.toLowerCase();

    if (query.length < 3 || !this.NombreDireccion(this.ciudadControl)) {
      this.calles = [];
      return;
    }

    this.direccionesService.ObtenerCalles(this.NombreDireccion(this.ciudadControl), query)
    .subscribe(response => {
      this.calles = response;
    });
  }
  //#endregion

  Guardar(){
    this.markFormTouched(this.formulario);
    if(!this.formulario.valid) return;

    if(!this.cliente){
      this.cliente = new Cliente();
    }

    this.cliente.nombre =  this.formulario.get('nombre')?.value;
    this.cliente.telefono =  this.formulario.get('telefono')?.value;
    this.cliente.celular =  this.formulario.get('celular')?.value;
    this.cliente.email =  this.formulario.get('email')?.value;
    this.cliente.contacto =  this.formulario.get('contacto')?.value;
    this.cliente.razonSocial =  this.formulario.get('razonSocial')?.value;
    this.cliente.idTipoDocumento =  this.formulario.get('tDocumento')?.value.id;
    this.cliente.idCondicionPago =  this.formulario.get('condPago')?.value.id;
    this.cliente.idCategoria =  this.formulario.get('categoria')?.value.id;
    this.cliente.idCondicionIva = this.formulario.get('condIva')?.value.id;
    this.cliente.idListaPrecio = this.formulario.get('lista')?.value.id;
    this.cliente.documento = this.formulario.get('documento')?.value;
    this.cliente.inicial = this.globalesService.EstandarizarDecimal(this.formulario.get('inicial')?.value) || 0;
    this.cliente.diasVencimiento = this.formulario.get('diasVencimiento')?.value || 0;

    const v = (path: string, prop?: string) => {
      const val = this.formulario.get(path)?.value;
      return prop ? (typeof val === 'string' ? val.trim() : (val?.[prop] ?? '')) : (val ?? '');
    };

    const calle = v('calle', 'nombre');
    const numero = v('numero');
    const ciudad = v('ciudad', 'nombre');
    const provincia = v('provincia', 'nombre');

    this.cliente.direcciones = [{
      resumen: [calle, numero, ciudad, provincia].filter(Boolean).join(', '),
      calle,
      numero,
      codPostal: v('codPostal'),
      localidad: ciudad,
      provincia,
      observaciones: ''
    }];
    
    if(this.cliente.id == 0){
      this.Agregar();      
    }else{
      this.Modificar();
    }
  }

  Agregar(){
    this.clientesService.Agregar(this.cliente)
      .subscribe(response => {
        if(response=='OK'){
          this.Notificaciones.Success("Cliente creado correctamente");
          if(this.desdeRouting)
            this.router.navigateByUrl('/clientes');
          else
            this.CerrarModal(true);
        }else{
          this.Notificaciones.Warn(response);
        }
      });
  }

  Modificar(){
    this.clientesService.Modificar(this.cliente)
      .subscribe(response => {
        if(response=='OK'){
          this.Notificaciones.Success("Cliente modificado correctamente");
          if(this.desdeRouting)
            this.router.navigateByUrl('/clientes');
          else
            this.CerrarModal(true);
        }else{
          this.Notificaciones.Warn(response);
        }
      });
  }

  CerrarModal(actualizar:boolean) {
    this.cerrar.emit(actualizar);
  }

  //Volver: si se accedió por ruta, vuelve al listado; si es modal, lo cierra sin actualizar.
  Volver() {
    if (this.desdeRouting) this.router.navigateByUrl('/clientes');
    else this.CerrarModal(false);
  }

  //Marca los campos del formulario como tocados para validar
  markFormTouched(control: AbstractControl) {
    if (control instanceof FormGroup || control instanceof FormArray) {
      Object.values(control.controls).forEach(c => this.markFormTouched(c));
    } else {
      control.markAsTouched();
      control.markAsDirty();
    }
  }
}
