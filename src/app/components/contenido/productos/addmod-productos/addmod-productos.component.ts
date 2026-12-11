import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FORMS_IMPORTS } from '../../../../imports/forms.import';
import { AbstractControl, FormArray, FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { MiscService } from '../../../../services/misc.service';
import { ClientesService } from '../../../../services/clientes.service';
import { ProductosService } from '../../../../services/productos.service';
import { GlobalesService } from '../../../../services/globales.service';
import { Cliente } from '../../../../models/Cliente';
import { Color, Genero, LineasTalle, Material, Producto, SubtipoProducto, TalleSeleccionable, Temporada, TipoProducto } from '../../../../models/Producto';
import { NotificacionesService } from '../../../../services/notificaciones.service';
import { UsuariosService } from '../../../../services/usuarios.service';
import { ActivatedRoute, Router } from '@angular/router';
import { Tooltip } from "primeng/tooltip";
import { SelectButtonModule } from 'primeng/selectbutton';
import { firstValueFrom, forkJoin, Observable } from 'rxjs';
import { ConfirmationService } from 'primeng/api';
import { ConfirmPopupModule } from 'primeng/confirmpopup';
import { Dialog } from 'primeng/dialog';
import { AddModClientesComponent } from '../../clientes/addmod-clientes/addmod-clientes.component';
import { ListboxModule } from 'primeng/listbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { Talle } from '../../../../models/Talle';
import { EncabezadoSeccionComponent } from '../../../compartidos/encabezado-seccion/encabezado-seccion.component';

@Component({
  selector: 'app-addmod-productos',
  standalone: true,
  imports: [
    ...FORMS_IMPORTS,
    //Tooltip,
    SelectButtonModule,
    ConfirmPopupModule,
    ConfirmDialogModule,
    Dialog,
    AddModClientesComponent,
    ListboxModule,
    EncabezadoSeccionComponent,
],
  providers: [ConfirmationService],
  templateUrl: './addmod-productos.component.html',
  styleUrl: './addmod-productos.component.scss',
})
export class AddmodProductosComponent {
  @Output() cerrar = new EventEmitter<boolean>(); //True: si hay que actualizar, False: si no hay que actualizar
  @Input() set productoEditar(value: number | undefined) { //Cliente a editar
    if (value){
      this.ObtenerProducto(value);
    } 
    else {
      this.formulario.reset(); //Si no hay valores reiniciamos el formulario
      this.ActualizarOpciones();
    }
  }

  producto:Producto;
  desdeRouting:boolean;

  decimal_mask: any;
  formulario: FormGroup;
  modalAddClienteVisible: boolean = false;

  empresas:any[] = [
    {id:70, descripcion:'CHAZA GOLF'},
    {id:81, descripcion:'SUELTO Y CONFIO'},
    {id:82, descripcion:'RETA'},
  ];
  clientes:Cliente[]=[];
  clientesFiltrados:Cliente[]=[];
  temporadas: Temporada[] = [];
  tiposProducto: TipoProducto[] = [];
  subtiposProducto: SubtipoProducto[] = [];
  generos: Genero[] = [];
  // Lo que ofrecen los selects: solo los activos (+ el valor que ya tiene el formulario, aunque esté dado de baja).
  // Las listas de arriba quedan completas porque ObtenerProducto busca ahí el valor guardado del producto.
  opcionesTemporadas: Temporada[] = [];
  opcionesTipos: TipoProducto[] = [];
  opcionesSubtipos: SubtipoProducto[] = [];
  opcionesGeneros: Genero[] = [];
  // Material: se ofrecen los activos + el que ya tiene el formulario. Color: los activos + los que el producto ya tiene
  // guardados (él y sus relacionados). Si un color dado de baja desaparece de la lista, el formulario lo toma como
  // "desmarcado" y al guardar eliminaría el producto relacionado de ese color.
  opcionesMateriales: Material[] = [];
  opcionesColores: Color[] = [];
  materiales: Material[] = [];
  coloresMaterial: Color[] = [];
  previousValue: any[] = [];

  //coloresSeleccionadosDescriptions: string = '';
  coloresExistentes: number[] = [];
  lineasTalles: LineasTalle[] = [];
  tallesSeleccionables: TalleSeleccionable[] = [];
  coloresSeleccionados: FormControl = new FormControl();

  talles:Talle[]=[];

  // Gate de UI (B4-209): oculta el campo costo y el botón "aplicar a todos" de costo
  // para quien no tenga el rol. NO reemplaza la validación del backend
  // (ocultarCostoTalles() en productosRoute.ts es la fuente de verdad, esto solo evita
  // mostrar un input que de todas formas el server va a ignorar/no va a mandar de vuelta).
  puedeVerCosto: boolean;

  constructor(
    private rutaActiva: ActivatedRoute,
    private router:Router,
    private miscService:MiscService,
    private fb: FormBuilder,
    private clientesService:ClientesService,
    private productosService:ProductosService,
    private Globales:GlobalesService,
    private Notificaciones:NotificacionesService,
    private confirmationService: ConfirmationService,
    private usuariosService:UsuariosService,
  ){
     this.puedeVerCosto = this.usuariosService.PuedeVerCostoYMargen();
     this.formulario = new FormGroup({
      empresa: new FormControl(70),
      cliente: new FormControl(''),
      temporada: new FormControl(''),
      producto: new FormControl(''),
      tipo: new FormControl(''),
      genero: new FormControl(''),
      material: new FormControl(''),
      lineaTalle: new FormControl(''),
      codigo: new FormControl('', [Validators.required, Validators.maxLength(4)]),
      nombre: new FormControl('', [Validators.required, Validators.maxLength(100)]),
      moldeleria: new FormControl(''),
      topeDescuento: new FormControl(''),
      tallesProducto: this.fb.array([])
    });

    //#region VALUE CHANGES
    // Suscripción para cuando cambia cliente
    this.formulario.get('cliente')?.valueChanges.subscribe((value) => {
      setTimeout(() => {
        if(value){
          const clienteId: string = this.clienteControl ? (this.clienteControl.id?.toString() ?? "") : "";
          const cliente: string = this.clienteControl ? (this.clienteControl.nombre?.toString().split(' ')[0] ?? "") : "";
          const tipoAbrev:string = this.tipoControl ? this.tipoControl.abreviatura?.toString() ?? "" : "";
          const subtipoAbrev:string = this.subtipoControl ? this.subtipoControl.abreviatura?.toString() ?? "" : "";

          // Actualiza efectivo sin disparar su valueChanges
          //this.formulario.get('codigo')?.setValue(clienteId + "-" + this.clienteControl.id?.toString(), { emitEvent: false });
          this.formulario.get('nombre')?.setValue(cliente + "-" + tipoAbrev + "-" + subtipoAbrev , { emitEvent: false });
        }
        
      }, 10);
    });

    // Suscripción para cuando cambia tipo de producto
    this.formulario.get('producto')?.valueChanges.subscribe((value) => {
      setTimeout(() => {
        if(value){
          const clienteId: string = this.clienteControl ? (this.clienteControl.id?.toString() ?? "") : "";
          const cliente: string = this.clienteControl ? (this.clienteControl.nombre?.toString().split(' ')[0] ?? "") : "";
          const tipoAbrev:string = this.tipoControl ? this.tipoControl.abreviatura?.toString() ?? "" : "";
          const subtipoAbrev:string = this.subtipoControl ? this.subtipoControl.abreviatura?.toString() ?? "" : "";

          // Actualiza efectivo sin disparar su valueChanges
          //this.formulario.get('codigo')?.setValue(clienteId + "-" + value.id, { emitEvent: false });
          this.formulario.get('nombre')?.setValue(cliente + "-" + tipoAbrev + "-" + subtipoAbrev , { emitEvent: false });
        }       
      }, 10);
    });

    // Suscripción para cuando cambia subtipo de producto
    this.formulario.get('tipo')?.valueChanges.subscribe((value) => {
      setTimeout(() => {
        if(value){
          const cliente: string = this.clienteControl ? (this.clienteControl.nombre?.toString().split(' ')[0] ?? "") : "";
          const tipoAbrev:string = this.tipoControl ? this.tipoControl.abreviatura?.toString() ?? "" : "";
          const subtipoAbrev:string = this.subtipoControl ? this.subtipoControl.abreviatura?.toString() ?? "" : "";

          // Actualiza efectivo sin disparar su valueChanges
          this.formulario.get('nombre')?.setValue(cliente + "-" + tipoAbrev + "-" + subtipoAbrev , { emitEvent: false });
        }        
      }, 10);
    });
    //#endregion
  }

  ngOnInit(): void {
    const path = this.rutaActiva.snapshot.routeConfig?.path;
    if(path === 'productos/add'){
      this.desdeRouting = true;
    }

    this.miscService.ObtenerLineasTalle()
    .subscribe(response => {
      this.lineasTalles = response;
    });

    this.miscService.ObtenerGeneros()
    .subscribe(response => {
      this.generos = response;
      this.ActualizarOpciones();
    });

    this.miscService.ObtenerMateriales()
    .subscribe(response => {
      this.materiales = response;
      this.formulario.get('material')?.setValue((this.materiales.find(m => !m.fechaBaja) ?? this.materiales[0]).id);
      this.ActualizarOpciones();
      this.MaterialChange();
    });

    this.miscService.ObtenerTiposProducto()
    .subscribe(response => {
      this.tiposProducto = response;
      this.ActualizarOpciones();
    });

    this.miscService.ObtenerSubtiposProducto()
    .subscribe(response => {
      this.subtiposProducto = response;
      this.ActualizarOpciones();
    });

    this.miscService.ObtenerTemporadas()
    .subscribe(response => {
      this.temporadas = response;
      this.ActualizarOpciones();
    });

    this.clientesService.SelectorClientes()
    .subscribe(response => {
      this.clientes = response;
    });

    this.miscService.ObtenerColores()
    .subscribe(response => {
      this.coloresMaterial = response;
      this.ActualizarOpciones();
    });

    this.miscService.ObtenerTalles()
    .subscribe(response => {
      this.talles = response;
    });
  }

  ngAfterViewInit() {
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

  //#region CONTROLES DEL FORMULARIO
  get codigoControl() {return this.formulario.get('codigo');}
  get nombreControl() {return this.formulario.get('nombre');}
  get temporadaControl() {return this.formulario.get('temporada')?.value;}
  get generoControl() {return this.formulario.get('genero')?.value;}
  get clienteControl() {return this.formulario.get('cliente')?.value;}
  get materialControl() {return this.formulario.get('material')?.value;}
  get tipoControl() {return this.formulario.get('producto')?.value;}
  get subtipoControl() {return this.formulario.get('tipo')?.value;}
  get lineaTalleControl() {return this.formulario.get('lineaTalle')?.value;}
  get tallesProductoControl(): FormArray {
    return this.formulario.get('tallesProducto') as FormArray;
  }

  SelectContent(event: FocusEvent) {
    const input = event.target as HTMLInputElement;
    input.select();
  }

  campoInvalido(campo: string): boolean {
    const control = this.formulario.get(campo);
    return !!(control && control.invalid && control.dirty);
  }

  // Producto / Tipo / Temporada / Género: se ofrecen solo los activos. Un valor dado de baja se sigue mostrando si el
  // formulario ya lo tiene seleccionado; si se filtrara también ahí, al editar un producto viejo ese dato se perdería al guardar.
  private OpcionesActivas<T extends { id?: number; fechaBaja?: string | null }>(lista: T[], control: string): T[] {
    const actual = this.formulario.get(control)?.value?.id;
    return lista.filter(x => !x.fechaBaja || x.id === actual);
  }

  private ActualizarOpciones(): void {
    this.opcionesTemporadas = this.OpcionesActivas(this.temporadas, 'temporada');
    this.opcionesTipos = this.OpcionesActivas(this.tiposProducto, 'producto');
    this.opcionesSubtipos = this.OpcionesActivas(this.subtiposProducto, 'tipo');
    this.opcionesGeneros = this.OpcionesActivas(this.generos, 'genero');

    const materialActual = this.formulario.get('material')?.value; // acá el control guarda el id
    this.opcionesMateriales = this.materiales.filter(m => !m.fechaBaja || m.id === materialActual);
    this.opcionesColores = this.coloresMaterial.filter(c => !c.fechaBaja || this.coloresExistentes.includes(c.id!));
  }

  ObtenerProducto(idProducto){
    this.productosService.ObtenerProducto(idProducto)
    .subscribe(response => {
      this.producto = new Producto(response);

      this.formulario.get('empresa')?.setValue(this.producto.empresa);
      this.formulario.get('temporada')?.setValue(this.temporadas.find(t=> t.id == this.producto.temporada?.id) ?? new Temporada());
      this.formulario.get('producto')?.setValue(this.tiposProducto.find(t=> t.id == this.producto.tipo?.id) ?? new TipoProducto());
      this.formulario.get('tipo')?.setValue(this.subtiposProducto.find(t=> t.id == this.producto.subtipo?.id) ?? new SubtipoProducto());
      this.formulario.get('genero')?.setValue(this.generos.find(t=> t.id == this.producto.genero?.id) ?? new Genero());
      this.ActualizarOpciones(); //Ahora que el formulario tiene el valor del producto, se conserva aunque esté dado de baja
      this.formulario.get('material')?.setValue(this.producto.material?.id);
      this.ActualizarOpciones(); //Ahora el material del producto también se conserva aunque esté dado de baja
      this.MaterialChange();
      this.formulario.get('moldeleria')?.setValue(this.producto.moldeleria);
      this.formulario.get('topeDescuento')?.setValue(this.producto.topeDescuento?.toString().replace('.', ','));
      
      const clienteSeleccionado = this.clientes.find(c=> c.id == this.producto.cliente);
      if(clienteSeleccionado)
        this.formulario.get('cliente')?.setValue(clienteSeleccionado);
      

      const idLineaTalle = this.producto.talles && this.producto.talles.length > 0 ? this.producto.talles[0].idLineaTalle : null
      this.formulario.get('lineaTalle')?.setValue(this.lineasTalles.find(l=> l.id == idLineaTalle) ?? new LineasTalle());
      this.LineaTalleChange();

      setTimeout(() => {
        this.formulario.get('nombre')?.setValue(this.producto.nombre);
        this.formulario.get('codigo')?.setValue(this.producto.codigo);
      }, 1000);


      //Marcamos los colores relacionados
      this.coloresExistentes = this.producto.relacionados!.map(r => r.color?.id!);
      this.coloresExistentes.push(this.producto.color?.id!); //Agregamos tambien el color del producto actual

      const seleccionados = this.coloresMaterial.filter(color =>
        this.coloresExistentes.includes(color.id!)
      );

      this.coloresSeleccionados.setValue(seleccionados);
      this.previousValue = [...(this.coloresSeleccionados.value || [])];
      this.ActualizarOpciones(); //Los colores guardados del producto se siguen ofreciendo aunque estén dados de baja

      // this.coloresMaterial.forEach(c => {
      //   c.seleccionado = this.coloresExistentes.includes(c.id!);
      // });

      //Armamos la descripcion de seleccionados
      // this.coloresSeleccionadosDescriptions = this.coloresMaterial
      // .filter(c => c.seleccionado)
      // .map(c => c.descripcion)
      // .join(', ');
      
      this.producto.talles?.forEach(pTalle => {
        const talleSeleccionado = this.tallesSeleccionables.find(t=> t.talle == pTalle.talle);
        if(talleSeleccionado){
          talleSeleccionado.seleccionado = true;
          const indice = this.tallesSeleccionables.indexOf(talleSeleccionado);

          this.tallesProductoControl.push(
            this.ConstruirRow(talleSeleccionado, indice)
          );

          setTimeout(() => {
            const indexInForm = this.tallesProductoControl.controls.findIndex(
              ctrl => ctrl.get('talle')?.value === talleSeleccionado.talle
            );
            if (indexInForm !== -1) {
              this.tallesProductoControl.at(indexInForm).get('id')?.setValue(pTalle.id);
              this.tallesProductoControl.at(indexInForm).get('precio')?.setValue(pTalle.precio!.toString().replace('.', ','));
              // pTalle.costo viene undefined si el rol no puede verlo (el backend ya lo saca
              // de la respuesta) o si el talle no tiene costo cargado todavía - en ambos
              // casos dejamos el control en '', nunca en '0'.
              if (pTalle.costo != null) {
                this.tallesProductoControl.at(indexInForm).get('costo')?.setValue(pTalle.costo.toString().replace('.', ','));
              }
            }
          }, 100);
        }
      });
    });
  }
  //#endregion

  Actualizar(valor:boolean){
    if(valor){
      this.clientesService.SelectorClientes()
      .subscribe(response => {
        this.clientes = response;
      });
    }
      
    this.modalAddClienteVisible = false;
  }


  //#region EVENTOS DE SELECCION
  MaterialChange(){
    //const materialSeleccionado = this.materiales.find(m=> m.id == this.materialControl);
    //this.coloresMaterial = materialSeleccionado?.colores!;
  }

  LineaTalleChange(){
    const lineaTalleSeleccionada = this.lineasTalles.find(l=> l.id == this.lineaTalleControl.id);
    this.formulario.setControl('tallesProducto', this.fb.array([]));
    this.tallesSeleccionables = (lineaTalleSeleccionada?.talles ?? []).map(talle => {
                                  return new TalleSeleccionable(
                                    {talle, seleccionado:false}
                                  )
                                });
  }

  FiltrarClientes(event: any) {
    const query = event.query.toLowerCase();
    this.clientesFiltrados = this.clientes.filter(c => {
      const nombre = (c.nombre ?? '').toLowerCase();
      const dni = (c.documento ?? '').toString();
      return nombre.includes(query) || dni.includes(query);
    });
  }

  SeleccionarColor(event: any) {
    const current = event.value || [];
    const removed = this.previousValue.filter(
      prev => !current.some(c => c.id === prev.id)
    );

    // Si no se removió nada → solo actualizar previous
    if (removed.length === 0) {
      this.previousValue = [...current];
      return;
    }

    const colorRemovido = removed[0];
    //const color = this.coloresMaterial.find(c => c.id === ) ?? new Color();

    if(this.coloresExistentes.length > 0){
      if(this.producto.color?.id == colorRemovido.id){
        this.Notificaciones.Warn("No puedes quitar el color del producto actual.");
        this.coloresSeleccionados.setValue(this.previousValue);
        return;
      }

      const fuePersistido = this.coloresExistentes.includes(colorRemovido.id);
      if(fuePersistido){
        this.confirmationService.confirm({
            key: 'borrarColor',
            message: '¿Seguro que deseas desmarcar este color? \nSe eliminará el producto relacionado a dicho color',
            header: 'Confirmación',
            closable: true,
            closeOnEscape: true,
            icon: 'pi pi-exclamation-triangle',
            rejectButtonProps: {
                label: 'No',
                severity: 'secondary',
                outlined: true,
            },
            acceptButtonProps: {
                label: 'Si',
            },
            accept: () => {
              const productoEliminar = this.producto.relacionados.find(p=> p.color!.id === colorRemovido.id);
              this.productosService.Eliminar(productoEliminar?.idProducto!)
              .subscribe(response => {
                if(response == 'OK'){
                  this.previousValue = [...current];
                  this.Notificaciones.Success("Color quitado correctamente");
                  return;
                }else{
                  this.Notificaciones.Warn("Ocurrió un error al intentar quitar el color.");
                  this.coloresSeleccionados.setValue(this.previousValue);
                  return;
                }
              });
            },
            reject: () => {
              this.coloresSeleccionados.setValue(this.previousValue);
              return;
            },
          });
        }
    }else{
      this.previousValue = [...current];
    }


      //if(colorRemovido.seleccionado){
        // this.confirmationService.confirm({
        //   target: event.target as EventTarget, 
        //   message: '¿Seguro que deseas desmarcar este color? \nSe eliminará el producto relacionado a dicho color',
        //   icon: 'pi pi-exclamation-triangle',
        //   acceptLabel: 'Sí',
        //   rejectLabel: 'No',
        //   rejectButtonProps: {
        //       severity: 'secondary',
        //       outlined: true
        //   },
        //   accept: () => {
        //     const productoEliminar = this.producto.relacionados.find(p=> p.color!.id === idColor);
        //     this.productosService.Eliminar(productoEliminar?.idProducto!)
        //     .subscribe(response => {
        //       if(response == 'OK'){
        //         color.seleccionado = false;
        //         this.Notificaciones.Success("Color quitado correctamente");
        //       }else{
        //         this.Notificaciones.Warn("Ocurrió un error al intentar quitar el color.")
        //       }
        //     });

        //   }
        // });
      // }else{
      //   color.seleccionado = true;
      // }
    //}else{
      //color.seleccionado = !color?.seleccionado;
    

    // this.coloresSeleccionadosDescriptions = this.coloresMaterial
    //   .filter(c => c.seleccionado)
    //   .map(c => c.descripcion)
    //   .join(', ');
  }

  SeleccionarTalle(indice:number) {
    this.tallesSeleccionables[indice].seleccionado = !this.tallesSeleccionables[indice].seleccionado;

    if(this.tallesSeleccionables[indice].seleccionado){
      this.tallesProductoControl.push(
        this.ConstruirRow(this.tallesSeleccionables[indice], indice)
      );
    }else{
      // buscar índice real dentro del FormArray
      const indexInForm = this.tallesProductoControl.controls.findIndex(
        ctrl => ctrl.get('talle')?.value === this.tallesSeleccionables[indice].talle
      );

      if (indexInForm !== -1) {
        this.tallesProductoControl.removeAt(indexInForm);
      }
    }
  }
  
  //Nota: no incluye "cantidad" (stock). El stock real por color/talle se administra
  //vía Órdenes de Ingreso/Ventas, no desde esta pantalla, y el backend lo preserva/ignora.
  ConstruirRow(item: any, indice:number): FormGroup {
    return this.fb.group({
      id: 0,
      ubicacion: indice,
      talle: [item.talle],
      precio: [''],
      // Se crea siempre, para cualquier rol: si el usuario no puede ver costo, el input
      // simplemente no se muestra (*puedeVerCosto en el html) y el control queda en '' -
      // Guardar() lo traduce a "no enviar el campo", nunca a 0. Ver ValidarYSerializarCostos.
      costo: [''],
      idLineaTalle: [this.lineaTalleControl.id]
    });
  }

  CopiarPrecioPrimerTalle() {
    const formArray = this.tallesProductoControl;
    if (!formArray.length) return;

    const precioBase = formArray.at(0).get('precio')?.value;
    if (!precioBase) return;

    formArray.controls.forEach((group, index) => {
      if (index !== 0) {
        group.get('precio')?.setValue(precioBase);
      }
    });

  }

  // Mismo patrón que CopiarPrecioPrimerTalle: copia el costo del talle 0 a los demás.
  // No se agrega confirmación ni ningún comportamiento nuevo - el de precio no la tiene.
  CopiarCostoPrimerTalle() {
    const formArray = this.tallesProductoControl;
    if (!formArray.length) return;

    const costoBase = formArray.at(0).get('costo')?.value;
    if (!costoBase) return;

    formArray.controls.forEach((group, index) => {
      if (index !== 0) {
        group.get('costo')?.setValue(costoBase);
      }
    });
  }
  //#endregion

  async Guardar(){
    this.markFormTouched(this.formulario);
    if(this.formulario.invalid) return;

    // const codigoExiste = await firstValueFrom(this.productosService.ValidarCodigo(this.formulario.get('codigo')?.value))
    // if(codigoExiste){
    //   this.Notificaciones.Warn("Ya existe un producto con este código.");

    // }

    // Bloqueo duro (pedido explícito del cliente, B4-209): el costo de un talle no puede
    // superar su propio precio de venta. Corre siempre, incluso si el usuario no ve el campo
    // costo, para no dejar pasar un valor ya cargado antes que ahora quedó inconsistente
    // porque se bajó el precio. Se valida ANTES de tocar los controles (misma fuente que
    // "aplicar a todos": si el problema vino de ahí, este chequeo lo agarra igual porque mira
    // el estado final de la grilla, no cómo se llegó a él).
    const tallesConCostoMayorAPrecio = this.tallesProductoControl.controls
      .map(ctrl => {
        const costoTexto = (ctrl.get('costo')?.value ?? '').toString().trim();
        if (!costoTexto) return null; // sin costo cargado: nada que validar en este talle
        const costo = this.Globales.EstandarizarDecimal(costoTexto);
        const precio = this.Globales.EstandarizarDecimal((ctrl.get('precio')?.value ?? '').toString());
        return costo > precio ? ctrl.get('talle')?.value : null;
      })
      .filter((talle): talle is string => !!talle);

    if (tallesConCostoMayorAPrecio.length) {
      this.Notificaciones.Warn(
        `El costo no puede ser mayor al precio de venta. Revisá el/los talle/s: ${tallesConCostoMayorAPrecio.join(', ')}.`
      );
      return;
    }

    if(!this.producto){
      this.producto = new Producto();
    }

    this.tallesProductoControl.value.forEach(element => {
      element.precio = this.Globales.EstandarizarDecimal(element.precio.toString());

      // costo: si vino vacío (talle sin costo cargado, o rol sin permiso de verlo - el
      // control existe igual pero nadie lo tocó) NO lo mandamos como 0. Undefined acá
      // significa "no enviar el campo", y el backend lo respeta con un COALESCE en el UPDATE
      // (ver productosRepository.ts) en vez de pisar el costo ya cargado con cero.
      const costoTexto = (element.costo ?? '').toString().trim();
      element.costo = costoTexto ? this.Globales.EstandarizarDecimal(costoTexto) : undefined;
    });

    if(this.clienteControl) this.producto.cliente = this.clienteControl.id;
    if(this.temporadaControl) this.producto.temporada = this.temporadaControl.id;
    if(this.tipoControl) this.producto.tipo = this.tipoControl.id;
    if(this.subtipoControl) this.producto.subtipo = this.subtipoControl.id;
    if(this.generoControl) this.producto.genero = this.generoControl.id;
    if(this.materialControl) this.producto.material = this.materialControl;

    this.producto.codigo = this.formulario.get('codigo')?.value.padStart(4, '0');
    this.producto.empresa = this.formulario.get('empresa')?.value;
    this.producto.nombre = this.formulario.get('nombre')?.value;
    this.producto.moldeleria = this.formulario.get('moldeleria')?.value == '' ? 0 : this.formulario.get('moldeleria')?.value;
    this.producto.talles = this.tallesProductoControl.value;
    let topeDescuento = this.formulario.get('topeDescuento')?.value == "" ? 100 : this.Globales.EstandarizarDecimal(this.formulario.get('topeDescuento')?.value);
    this.producto.topeDescuento = topeDescuento;
    let operaciones$: Observable<any>[] = [];
        
    //Agregando
    if(this.producto.id == 0){
      operaciones$ = this.coloresSeleccionados.value.map(color => {
        const productoAInsertar = { ...this.producto };
        // Clonamos los talles por color: coloresSeleccionados.value.map() arma N
        // operaciones que forkJoin dispara recien al subscribe(), todas juntas. Si
        // seguimos mutando this.producto.talles (array compartido entre iteraciones)
        // cada vuelta del forEach pisa el codigoBarra de los colores anteriores con
        // el del ultimo color procesado, antes de que salga ningun request (bug real
        // detectado en produccion, sep-2026 - "ya existe" al agregar 2+ colores juntos).
        productoAInsertar.talles = this.producto.talles!.map(t => ({ ...t }));

        productoAInsertar.talles.forEach(elemento => {
          const idTalle = this.talles.find(x => x.descripcion === elemento.talle && x.idLineaTalle === elemento.idLineaTalle)?.id;
          elemento.codigoBarra = this.GenerarCodigo(this.producto.empresa!, this.producto.codigo!, idTalle!, color.id);
        });
        productoAInsertar.color = color;
        productoAInsertar.proceso = 1;
        return this.productosService.Agregar(productoAInsertar);      
      });
    }
    //Modificando
    else {
      if (this.producto.id && this.producto.color?.id) {

        // Modificar producto principal
        const productoPrincipal = this.prepararProductoModificar(
          this.producto.id,
          this.producto.color.id
        );
        operaciones$.push(this.productosService.Modificar(productoPrincipal));

        // Modificar los relacionados YA existentes
        this.producto.relacionados?.forEach(rel => {
          if (!rel.idProducto || !rel.color?.id) return;

          const productoRelacionado = this.prepararProductoModificar(
            rel.idProducto,
            rel.color.id
          );
          operaciones$.push(this.productosService.Modificar(productoRelacionado));
        });

        // NUEVO: Insertar colores que no existían antes
        const idsExistentes = new Set([
          this.producto.color.id,
          ...(this.producto.relacionados?.map(r => r.color?.id).filter(Boolean) ?? [])
        ]);

        const coloresNuevos = this.coloresSeleccionados.value.filter(
          (color: any) => !idsExistentes.has(color.id)
        );

        coloresNuevos.forEach((color: any) => {
          const productoAInsertar = { ...this.producto };
          // Mismo fix que en el alta: clonamos los talles por color para no compartir
          // referencia entre las N operaciones en paralelo del forkJoin.
          productoAInsertar.talles = this.producto.talles!.map(t => ({ ...t }));

          productoAInsertar.talles.forEach(elemento => {
            // Filtramos tambien por idLineaTalle (antes solo por descripcion): si el
            // catalogo tiene el mismo nombre de talla en mas de una linea (ej. "M"/"L"
            // conviven en linea 4 y linea 6), find() sin este filtro podia traer el
            // idTalle de la linea equivocada y generar un codigo_barra que no
            // corresponde a este producto (bug real confirmado en datos de produccion,
            // sep-2026 - producto 1251).
            const idTalle = this.talles.find(x => x.descripcion === elemento.talle && x.idLineaTalle === elemento.idLineaTalle)?.id;
            elemento.codigoBarra = this.GenerarCodigo(
              this.producto.empresa!,
              this.producto.codigo!,
              idTalle!,
              color.id
            );
          });

          productoAInsertar.color = color;
          productoAInsertar.id = 0;        // forzar INSERT
          productoAInsertar.proceso = 1;
          operaciones$.push(this.productosService.Agregar(productoAInsertar));
        });
      }
    }

    forkJoin(operaciones$).subscribe(respuestas => {
      
      const ok = respuestas.filter(r => r === 'OK').length;
      const existen = respuestas.filter(r => r === 'Ya existe un producto con el mismo código y color.').length;
      // Cualquier otra respuesta (ni 'OK' ni el mensaje de código+color) es un mensaje
      // específico que mandó el backend (ej. código de barra duplicado con el artículo
      // que choca) - se muestra tal cual en vez de esconderlo en un genérico.
      const otrosMensajes = respuestas.filter(r =>
        r !== 'OK' && r !== 'Ya existe un producto con el mismo código y color.'
      ) as string[];
      const fallos = otrosMensajes.length;

      if (ok === respuestas.length) {
        this.coloresExistentes = this.coloresSeleccionados.value.map((c: any) => c.id);
        this.Notificaciones.Success("Los productos fueron procesados correctamente");
      } else if(existen === respuestas.length){
        this.Notificaciones.Warn("Ya existen productos con el mismo código y color seleccionado.");
        return;
      }else if(fallos === respuestas.length){
        new Set(otrosMensajes).forEach(msg => this.Notificaciones.Warn(msg));
        return;
      }else {
        this.coloresExistentes = this.coloresSeleccionados.value.map((c: any) => c.id);
        this.Notificaciones.Warn(`Solo ${ok} de ${respuestas.length} productos se procesaron correctamente.`);
        if(existen > 0){
          this.Notificaciones.Warn(`Hay ${existen} productos con el mismo código y color seleccionado.`);
        }
        new Set(otrosMensajes).forEach(msg => this.Notificaciones.Warn(msg));
      }

      if(this.desdeRouting)
        this.router.navigateByUrl('/productos');
      else
        this.CerrarModal(true);    
    });
  }

  private prepararProductoModificar(idProducto: number, colorId: number): Producto {

    const producto: Producto = {
      ...this.producto,
      id: idProducto,
      color: { id: colorId },
      talles: this.producto.talles?.map(t => ({ ...t })) ?? []
    };

    producto.talles!.forEach(elemento => {

      // Buscamos por descripcion + idLineaTalle (antes era un Map solo por
      // descripcion: con talles duplicados entre lineas - ej. "M"/"L" en linea 4 y
      // linea 6 - el Map se quedaba con el ultimo que pisara la clave y recalculaba
      // el codigo_barra de CUALQUIER producto con esa talla ambigua usando el idTalle
      // de la linea equivocada, en cada guardado. Bug real confirmado en datos de
      // produccion, sep-2026 - producto 1251).
      const idTalle = this.talles.find(
        t => t.descripcion === elemento.talle && t.idLineaTalle === elemento.idLineaTalle
      )?.id;
      if (!idTalle) return;

      elemento.codigoBarra = this.GenerarCodigo(
        producto.empresa!,
        producto.codigo!,
        idTalle,
        colorId
      );
    });

    return producto;
  }

  GenerarCodigo(empresa:number, codigo:string, talle:number, color:number){
    const emp = empresa.toString().padStart(2, '0');
    const cod = codigo.toString().padStart(4, '0');
    const tal = talle.toString().padStart(3, '0');
    const col = color.toString().padStart(4, '0');

    return `${emp}${cod}${tal}${col}`;
  }

  CerrarModal(actualizar:boolean) {
    this.cerrar.emit(actualizar);
  }

  //Volver: si se accedió por ruta, vuelve al listado; si es modal, lo cierra sin actualizar.
  Volver() {
    if (this.desdeRouting) this.router.navigateByUrl('/productos');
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
