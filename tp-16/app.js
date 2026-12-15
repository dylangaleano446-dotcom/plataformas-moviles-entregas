// Dirección de la API
const URL_API = "https://api.tvmaze.com";
const POR_PAGINA = 24;

// Los valores van en inglés porque así los devuelve la API
const generos = [
  { nombre: "Todas", valor: "" },
  { nombre: "Drama", valor: "Drama" },
  { nombre: "Comedia", valor: "Comedy" },
  { nombre: "Acción", valor: "Action" },
  { nombre: "Ciencia ficción", valor: "Science-Fiction" },
  { nombre: "Crimen", valor: "Crime" },
  { nombre: "Terror", valor: "Horror" },
  { nombre: "Anime", valor: "Anime" }
];

const estados = {
  "Running": "En emisión",
  "Ended": "Finalizada",
  "To Be Determined": "A definir",
  "In Development": "En desarrollo"
};

// Elementos del HTML
const grilla = document.getElementById("grilla");
const resumen = document.getElementById("resumen");
const contenedorGeneros = document.getElementById("generos");
const formulario = document.getElementById("formulario");
const buscador = document.getElementById("buscador");
const btnTodas = document.getElementById("btn-todas");
const btnMas = document.getElementById("btn-mas");
const btnReintentar = document.getElementById("btn-reintentar");
const cajaError = document.getElementById("error");
const textoError = document.getElementById("error-texto");
const sinResultados = document.getElementById("sin-resultados");
const cargandoDiv = document.getElementById("cargando");
const modalTitulo = document.getElementById("modal-titulo");
const modalCuerpo = document.getElementById("modal-cuerpo");
const modal = new bootstrap.Modal(document.getElementById("modal"));

// Variables del programa
let series = [];            // series descargadas
let paginaApi = 0;          // próxima página a pedir
let hayMasPaginas = true;
let modo = "todas";         // "todas" o "busqueda"
let textoBuscado = "";
let generoActual = "";
let cantidadVisible = POR_PAGINA;
let cargando = false;
let ultimaTarea = null;     // para el botón Reintentar

// ---------- Funciones auxiliares ----------

function imagenSegura(url) {
  return url.replace("http://", "https://");
}

function nombreGenero(valor) {
  for (let i = 0; i < generos.length; i++) {
    if (generos[i].valor === valor) {
      return generos[i].nombre;
    }
  }
  return valor;
}

// Series que cumplen con el género elegido
function seriesFiltradas() {
  if (generoActual === "") {
    return series;
  }
  return series.filter(function (serie) {
    return serie.genres.includes(generoActual);
  });
}

// ---------- Pedidos a la API ----------

async function pedir(url) {
  const respuesta = await fetch(url);
  if (!respuesta.ok) {
    const error = new Error("la API respondió con el estado " + respuesta.status);
    error.estado = respuesta.status;
    throw error;
  }
  return respuesta.json();
}

async function cargarPagina() {
  try {
    const lista = await pedir(URL_API + "/shows?page=" + paginaApi);
    paginaApi++;
    lista.forEach(function (serie) {
      if (serie.image) {
        series.push(serie);
      }
    });
  } catch (error) {
    if (error.estado === 404) {
      hayMasPaginas = false; // se acabaron las páginas
    } else {
      throw error;
    }
  }
}

// Pide páginas hasta tener suficientes series para mostrar
async function completarSeries() {
  let intentos = 0;
  while (modo === "todas" && hayMasPaginas && seriesFiltradas().length < cantidadVisible && intentos < 4) {
    await cargarPagina();
    intentos++;
  }
}

// ---------- Mostrar en pantalla ----------

function crearTarjeta(serie) {
  const col = document.createElement("div");
  col.className = "col";

  const generosTexto = serie.genres.slice(0, 3).join(" · ") || "Sin género";
  let puntaje = "Sin puntaje";
  if (serie.rating.average) {
    puntaje = "★ " + serie.rating.average;
  }

  col.innerHTML = `
    <article class="tarjeta">
      <img src="${imagenSegura(serie.image.medium)}" alt="Póster de ${serie.name}" loading="lazy">
      <div class="tarjeta-cuerpo">
        <h2>${serie.name}</h2>
        <p class="tarjeta-generos">${generosTexto}</p>
        <p class="tarjeta-puntaje">${puntaje}</p>
        <button type="button" class="btn btn-outline-warning btn-sm w-100">Ver más</button>
      </div>
    </article>
  `;

  col.querySelector("button").addEventListener("click", function () {
    abrirDetalle(serie);
  });

  return col;
}

function mostrar() {
  const filtradas = seriesFiltradas();
  const visibles = filtradas.slice(0, cantidadVisible);

  grilla.innerHTML = "";
  visibles.forEach(function (serie) {
    grilla.appendChild(crearTarjeta(serie));
  });

  sinResultados.classList.toggle("d-none", visibles.length > 0 || cargando);

  let texto = "";
  if (visibles.length > 0) {
    texto = "Mostrando " + visibles.length + " series";
    if (modo === "busqueda") {
      texto += " para \"" + textoBuscado + "\"";
    }
    if (generoActual !== "") {
      texto += " · género: " + nombreGenero(generoActual);
    }
  }
  resumen.textContent = texto;

  const hayMas = filtradas.length > cantidadVisible || (modo === "todas" && hayMasPaginas);
  btnMas.classList.toggle("d-none", !hayMas);
}

function mostrarError(error) {
  let mensaje = error.message;
  if (mensaje === "Failed to fetch") {
    mensaje = "no hay conexión con la API (revisá tu internet)";
  }
  textoError.textContent = "No pudimos cargar las series: " + mensaje + ".";
  cajaError.classList.remove("d-none");
}

function marcarGenero(valor) {
  const botones = contenedorGeneros.querySelectorAll("button");
  botones.forEach(function (boton) {
    boton.classList.toggle("activo", boton.dataset.valor === valor);
  });
}

// Ejecuta una tarea mostrando el spinner y controlando errores
async function ejecutar(tarea) {
  if (cargando) {
    return;
  }
  ultimaTarea = tarea;
  cargando = true;
  btnMas.disabled = true;
  cajaError.classList.add("d-none");
  cargandoDiv.classList.remove("d-none");

  try {
    await tarea();
  } catch (error) {
    mostrarError(error);
  }

  cargando = false;
  btnMas.disabled = false;
  cargandoDiv.classList.add("d-none");
  mostrar();
}

// ---------- Acciones ----------

async function verTodas() {
  modo = "todas";
  textoBuscado = "";
  generoActual = "";
  marcarGenero("");
  series = [];
  paginaApi = 0;
  hayMasPaginas = true;
  cantidadVisible = POR_PAGINA;
  grilla.innerHTML = "";
  await completarSeries();
}

async function buscarSeries(texto) {
  modo = "busqueda";
  textoBuscado = texto;
  generoActual = "";
  marcarGenero("");
  series = [];
  hayMasPaginas = false;
  cantidadVisible = POR_PAGINA;
  grilla.innerHTML = "";

  const resultados = await pedir(URL_API + "/search/shows?q=" + encodeURIComponent(texto));
  resultados.forEach(function (resultado) {
    if (resultado.show.image) {
      series.push(resultado.show);
    }
  });
}

async function verMas() {
  cantidadVisible = cantidadVisible + POR_PAGINA;
  await completarSeries();
}

async function elegirGenero(valor) {
  generoActual = valor;
  cantidadVisible = POR_PAGINA;
  marcarGenero(valor);
  await completarSeries();
}

// ---------- Ventana de detalle ----------

function abrirDetalle(serie) {
  let canal = "";
  if (serie.network) {
    canal = serie.network.name;
  } else if (serie.webChannel) {
    canal = serie.webChannel.name;
  }

  const datos = [
    ["Géneros", serie.genres.join(", ")],
    ["Estado", estados[serie.status] || serie.status],
    ["Estreno", serie.premiered],
    ["Finalización", serie.ended],
    ["Idioma", serie.language],
    ["Emisión", canal],
    ["Duración", serie.runtime ? serie.runtime + " min" : ""],
    ["Puntaje", serie.rating.average ? "★ " + serie.rating.average + " / 10" : ""]
  ];

  let lista = "";
  datos.forEach(function (dato) {
    if (dato[1]) {
      lista += "<dt>" + dato[0] + "</dt><dd>" + dato[1] + "</dd>";
    }
  });

  let sinopsis = "";
  if (serie.summary) {
    sinopsis = "<h3 class='fs-6 mt-4'>Sinopsis</h3>" + serie.summary;
  }

  let enlace = "";
  if (serie.officialSite) {
    enlace = "<a class='btn btn-outline-warning btn-sm' href='" + serie.officialSite + "' target='_blank' rel='noopener'>Sitio oficial</a>";
  }

  modalTitulo.textContent = serie.name;
  modalCuerpo.innerHTML = `
    <div class="row g-4">
      <div class="col-12 col-md-5 text-center">
        <img class="poster-modal" src="${imagenSegura(serie.image.original)}" alt="Póster de ${serie.name}">
      </div>
      <div class="col-12 col-md-7">
        <dl class="datos">${lista}</dl>
        ${sinopsis}
        ${enlace}
      </div>
    </div>
  `;
  modal.show();
}

// ---------- Eventos ----------

generos.forEach(function (genero) {
  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = "genero";
  boton.textContent = genero.nombre;
  boton.dataset.valor = genero.valor;
  boton.addEventListener("click", function () {
    ejecutar(function () {
      return elegirGenero(genero.valor);
    });
  });
  contenedorGeneros.appendChild(boton);
});

formulario.addEventListener("submit", function (evento) {
  evento.preventDefault();
  const texto = buscador.value.trim();
  if (texto !== "") {
    ejecutar(function () {
      return buscarSeries(texto);
    });
  }
});

btnTodas.addEventListener("click", function () {
  buscador.value = "";
  ejecutar(verTodas);
});

btnMas.addEventListener("click", function () {
  ejecutar(verMas);
});

btnReintentar.addEventListener("click", function () {
  ejecutar(ultimaTarea);
});

// ---------- Inicio ----------
marcarGenero("");
ejecutar(verTodas);
