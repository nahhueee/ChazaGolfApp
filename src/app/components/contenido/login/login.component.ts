import { Component } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { NgxSpinnerModule, NgxSpinnerService } from "ngx-spinner";
import { Usuario } from '../../../models/Usuario';
import { Router } from '@angular/router';
import { NotificacionesService } from '../../../services/notificaciones.service';
import { UsuariosService } from '../../../services/usuarios.service';
import { ParametrosService } from '../../../services/parametros.service';
import { FORMS_IMPORTS } from '../../../imports/forms.import';
import { environment } from '../../../environments/environment';
import { APP_VERSION } from '../../../version';

@Component({
  selector: 'app-login.component',
  standalone: true,
  imports: [
    ...FORMS_IMPORTS,
    NgxSpinnerModule,
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  //Fondos tema claro
  backsWhite = [
    {path: "backgrounds/white/1.jpg"},
    {path: "backgrounds/white/2.jpg"},
    {path: "backgrounds/white/3.jpg"},
    {path: "backgrounds/white/4.jpg"},
    {path: "backgrounds/white/5.jpg"},
    {path: "backgrounds/white/6.jpg"},
  ];

  //Fondos tema oscuro
  backsDark = [
    {path: "backgrounds/dark/1.jpg"},
    {path: "backgrounds/dark/2.jpg"},
    {path: "backgrounds/dark/3.jpg"},
    {path: "backgrounds/dark/4.jpg"},
    {path: "backgrounds/dark/5.jpg"},
    {path: "backgrounds/dark/6.jpg"},
  ];

  nombre = "";
  background:string;
  pathIcon:string;
  formulario: FormGroup;

  // Versión del build actual + ambiente (mismo criterio que el pill de navegacion.component.ts:
  // no usar environment.production para distinguir test, ver environment.envName).
  version = APP_VERSION;
  entorno = environment.envName !== 'production' ? environment.envName.toUpperCase() : '';
 
  usuario:Usuario;
  esAdmin:boolean;
  esDark:boolean;

  constructor(
    private router:Router,
    private Notificaciones:NotificacionesService,
    private usuariosService:UsuariosService,
    private spinner: NgxSpinnerService,
  ) {
    this.formulario = new FormGroup({
      usuario: new FormControl('', [Validators.required]),
      pass: new FormControl('', [Validators.required]),
    });

    this.esDark = localStorage.getItem('theme') === 'dark';
  }

  ngOnInit(): void {
    // Revisa si el tema es white o dark, luego obtiene una imagen de fondo al azar dependiendo el tema
    // El color del icono cambia segun el tema
    if(this.esDark){
      this.background = this.backsDark[Math.floor(Math.random() * this.backsDark.length)].path;
      this.pathIcon = "IconoWhite.png"
    }else{
      this.background = this.backsWhite[Math.floor(Math.random() * this.backsWhite.length)].path;
      this.pathIcon = "IconoBlack.png"
    }
  }

  Ingresar(){
    if(this.formulario.invalid) return;

    const usuario = this.formulario.get("usuario")?.value;
    const pass = this.formulario.get("pass")?.value;

    this.usuariosService.Login(usuario, pass)
    .subscribe(async response=> {
      if (response) {
        this.usuario = response;
        const sesion = {
          data: {
            idUsuario: this.usuario.id?.toString()!,
            nombre: this.usuario.nombre!,
            cargo: this.usuario.cargo!,
            usuario: this.usuario.usuario,
            idCaja: this.usuario.idCaja,
            // Token JWT devuelto por el login: reemplaza al viejo archivo de sesión
            // del backend (se pisaba con el último login). ApiService lo usa para
            // el header Authorization en cada request.
            token: (response as any).token,
            // Permiso por usuario de la Factura "sin productos o servicios" (2-dic-2026),
            // ver UsuariosService.PuedeFacturarSinProductos.
            permiteFacturaSinProductos: Number((response as any).permiteFacturaSinProductos) === 1
          },
          timestamp: new Date().getTime(),
        };
        localStorage.setItem('sesion', JSON.stringify(sesion));
        this.spinner.show("welcomeSpinner");

        this.nombre = this.usuario.nombre!;

        setTimeout(() => {
          this.spinner.hide("welcomeSpinner");
          this.router.navigate(['inicio'])
        }, 2500);

      } else{
        this.Notificaciones.Warn("Usuario o contraseña incorrecto");
        this.formulario.get("pass")?.setValue("");
      }
    });    
   
  }

  campoInvalido(campo: string): boolean {
    const control = this.formulario.get(campo);
    return !!(control && control.invalid && control.dirty);
  }
}
