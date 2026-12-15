const API_URL = "https://api.tvmaze.com";
const CANTIDAD_POR_PAGINA = 24;

const GENEROS = [
  { nombre: "Todas", valor: "" },
  { nombre: "Drama", valor: "Drama" },
  { nombre: "Comedia", valor: "Comedy" },
  { nombre: "Acción", valor: "Action" },
  { nombre: "Ciencia ficción", valor: "Science-Fiction" },
  { nombre: "Crimen", valor: "Crime" },
  { nombre: "Terror", valor: "Horror" },
  { nombre: "Anime", valor: "Anime" }
];

const ESTADOS = {
  "Running": "En emisión",
  "Ended": "Finalizada",
  "To Be Determined": "A definir",
  "In Development": "En desarrollo"
};

const grid = document.getElementById("grid");
const summary = document.getElementById("summary");
const categoriesBox = document.getElementById("categories");
const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search");
const resetBtn = document.getElementById("reset-btn");
const initialSpinner = document.getElementById("initial-spinner");
const errorBox = document.getElementById("error-box");
const errorText = document.getElementById("error-text");
const retryBtn = document.getElementById("retry-btn");
const emptyMsg = document.getElementById("empty");
const loadMoreBtn = document.getElementById("load-more");
const loadMoreSpinner = document.getElementById("load-more-spinner");
const loadMoreLabel = document.getElementById("load-more-label");

const modal = new bootstrap.Modal(document.getElementById("detail-modal"));
const detailTitle = document.getElementById("detail-title");
const detailBody = document.getElementById("detail-body");

let seriesGuardadas = [];
let modo = "explorar";
let textoBusqueda = "";
let generoActual = "";
let paginaApi = 0;
let finDeApi = false;
let cantidadVisible = CANTIDAD_POR_PAGINA;

function crearBotonesGeneros() {
  categoriesBox.innerHTML = "";
  for (let i = 0; i < GENEROS.length; i++) {
    const gen = GENEROS[i];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip";
    if (gen.valor === generoActual) {
      btn.classList.add("active");
    }
    btn.textContent = gen.nombre;
    btn.addEventListener("click", function () {
      cambiarGenero(gen.valor);
    });
    categoriesBox.appendChild(btn);
  }
}

async function cargarSeriesIniciales() {
  modo = "explorar";
  textoBusqueda = "";
  generoActual = "";
  seriesGuardadas = [];
  paginaApi = 0;
  finDeApi = false;
  cantidadVisible = CANTIDAD_POR_PAGINA;

  crearBotonesGeneros();
  limpiarPantalla();
  initialSpinner.classList.remove("d-none");

  try {
    await traerMasDeLaApi();
    mostrarSeries();
  } catch (error) {
    console.error(error);
    mostrarError("No se pudieron cargar las series. Revisá tu conexión.");
  } finally {
    initialSpinner.classList.add("d-none");
  }
}

async function buscarSeries(texto) {
  modo = "buscar";
  textoBusqueda = texto;
  generoActual = "";
  seriesGuardadas = [];
  finDeApi = true;
  cantidadVisible = CANTIDAD_POR_PAGINA;

  crearBotonesGeneros();
  limpiarPantalla();
  initialSpinner.classList.remove("d-none");

  try {
    const url = API_URL + "/search/shows?q=" + encodeURIComponent(texto);
    const respuesta = await fetch(url);
    if (!respuesta.ok) {
      throw new Error("Error en la búsqueda");
    }
    const datos = await respuesta.json();

    for (let i = 0; i < datos.length; i++) {
      const serie = datos[i].show;
      if (serie && serie.image && serie.image.medium) {
        seriesGuardadas.push(serie);
      }
    }
    mostrarSeries();
  } catch (error) {
    console.error(error);
    mostrarError("Hubo un problema al buscar la serie.");
  } finally {
    initialSpinner.classList.add("d-none");
  }
}

async function traerMasDeLaApi() {
  let intentos = 0;
  while (filtrarSeries().length < cantidadVisible && !finDeApi && intentos < 4) {
    const url = API_URL + "/shows?page=" + paginaApi;
    const respuesta = await fetch(url);

    if (respuesta.status === 404) {
      finDeApi = true;
      break;
    }
    if (!respuesta.ok) {
      throw new Error("Error al conectar con la API");
    }

    const lista = await respuesta.json();
    paginaApi++;
    intentos++;

    for (let i = 0; i < lista.length; i++) {
      const serie = lista[i];
      const yaExiste = seriesGuardadas.some(function (s) {
        return s.id === serie.id;
      });
      if (serie && serie.image && serie.image.medium && !yaExiste) {
        seriesGuardadas.push(serie);
      }
    }
  }
}

function filtrarSeries() {
  if (generoActual === "") {
    return seriesGuardadas;
  }
  return seriesGuardadas.filter(function (serie) {
    return Array.isArray(serie.genres) && serie.genres.includes(generoActual);
  });
}

function mostrarSeries() {
  const filtradas = filtrarSeries();
  const paraMostrar = filtradas.slice(0, cantidadVisible);

  grid.innerHTML = "";

  if (paraMostrar.length === 0) {
    emptyMsg.classList.remove("d-none");
    summary.textContent = "";
    loadMoreBtn.classList.add("d-none");
    return;
  }

  emptyMsg.classList.add("d-none");

  for (let i = 0; i < paraMostrar.length; i++) {
    const serie = paraMostrar[i];
    const imagen = serie.image.medium.replace("http://", "https://");
    const generosArr = Array.isArray(serie.genres) ? serie.genres : [];
    const generosTexto = generosArr.length > 0 ? generosArr.slice(0, 3).join(" · ") : "Sin género";
    const puntaje = serie.rating && serie.rating.average ? "★ " + serie.rating.average : "Sin puntaje";

    const col = document.createElement("div");
    col.className = "col";
    col.innerHTML =
      '<article class="show-card">' +
        '<img class="show-poster" src="' + imagen + '" alt="Póster de ' + serie.name + '" loading="lazy">' +
        '<div class="show-body">' +
          '<h2 class="show-name">' + serie.name + '</h2>' +
          '<p class="show-genres mb-1">' + generosTexto + '</p>' +
          '<p class="show-rating">' + puntaje + '</p>' +
          '<button type="button" class="btn btn-outline-tv btn-sm w-100" data-id="' + serie.id + '">' +
            'Ver más' +
          '</button>' +
        '</div>' +
      '</article>';
    grid.appendChild(col);
  }

  let textoResumen = "Mostrando " + paraMostrar.length + " series";
  if (modo === "buscar") {
    textoResumen += ' para "' + textoBusqueda + '"';
  }
  if (generoActual !== "") {
    const genObj = GENEROS.find(function (g) {
      return g.valor === generoActual;
    });
    textoResumen += " · género: " + (genObj ? genObj.nombre : generoActual);
  }
  summary.textContent = textoResumen;

  const hayMas = filtradas.length > cantidadVisible || (modo === "explorar" && !finDeApi);
  if (hayMas) {
    loadMoreBtn.classList.remove("d-none");
  } else {
    loadMoreBtn.classList.add("d-none");
  }
}

async function cambiarGenero(nuevoGenero) {
  generoActual = nuevoGenero;
  cantidadVisible = CANTIDAD_POR_PAGINA;
  crearBotonesGeneros();
  errorBox.classList.add("d-none");

  if (modo === "explorar") {
    initialSpinner.classList.remove("d-none");
    try {
      await traerMasDeLaApi();
    } catch (error) {
      console.error(error);
      mostrarError("Error al filtrar las series.");
    } finally {
      initialSpinner.classList.add("d-none");
    }
  }
  mostrarSeries();
}

function verDetalle(id) {
  const serie = seriesGuardadas.find(function (s) {
    return String(s.id) === String(id);
  });
  if (!serie) return;

  const imagen = (serie.image.original || serie.image.medium).replace("http://", "https://");
  const canal = (serie.network && serie.network.name) || (serie.webChannel && serie.webChannel.name) || "No especificado";
  const estado = ESTADOS[serie.status] || serie.status || "Desconocido";
  const generosArr = Array.isArray(serie.genres) ? serie.genres : [];
  const generos = generosArr.length > 0 ? generosArr.join(", ") : "Sin género";
  const puntaje = serie.rating && serie.rating.average ? "★ " + serie.rating.average + " / 10" : "Sin puntaje";
  const duracion = serie.runtime ? serie.runtime + " min" : "No especificada";
  const sinopsis = serie.summary ? serie.summary : "<p>Sin sinopsis disponible.</p>";

  let botonSitio = "";
  if (serie.officialSite) {
    botonSitio = '<a class="btn btn-outline-tv btn-sm mt-2" href="' + serie.officialSite + '" target="_blank" rel="noopener">Sitio oficial</a>';
  }

  detailTitle.textContent = serie.name;
  detailBody.innerHTML =
    '<div class="row g-4">' +
      '<div class="col-12 col-md-5 text-center">' +
        '<img class="detail-poster" src="' + imagen + '" alt="Póster de ' + serie.name + '">' +
      '</div>' +
      '<div class="col-12 col-md-7">' +
        '<dl class="detail-list">' +
          '<dt>Géneros</dt><dd>' + generos + '</dd>' +
          '<dt>Estado</dt><dd>' + estado + '</dd>' +
          '<dt>Estreno</dt><dd>' + (serie.premiered || "Sin fecha") + '</dd>' +
          '<dt>Idioma</dt><dd>' + (serie.language || "No especificado") + '</dd>' +
          '<dt>Emisión</dt><dd>' + canal + '</dd>' +
          '<dt>Duración</dt><dd>' + duracion + '</dd>' +
          '<dt>Puntaje</dt><dd>' + puntaje + '</dd>' +
        '</dl>' +
        '<h3 class="fs-6 fw-bold mt-4">Sinopsis</h3>' +
        '<div class="detail-text">' + sinopsis + '</div>' +
        botonSitio +
      '</div>' +
    '</div>';

  modal.show();
}

function limpiarPantalla() {
  grid.innerHTML = "";
  summary.textContent = "";
  errorBox.classList.add("d-none");
  emptyMsg.classList.add("d-none");
  loadMoreBtn.classList.add("d-none");
}

function mostrarError(mensaje) {
  errorText.textContent = mensaje;
  errorBox.classList.remove("d-none");
}

grid.addEventListener("click", function (e) {
  const btn = e.target.closest("button[data-id]");
  if (btn) {
    verDetalle(btn.dataset.id);
  }
});

searchForm.addEventListener("submit", function (e) {
  e.preventDefault();
  const texto = searchInput.value.trim();
  if (texto !== "") {
    buscarSeries(texto);
  }
});

resetBtn.addEventListener("click", function () {
  searchInput.value = "";
  cargarSeriesIniciales();
});

loadMoreBtn.addEventListener("click", async function () {
  loadMoreBtn.disabled = true;
  loadMoreSpinner.classList.remove("d-none");
  loadMoreLabel.textContent = "Cargando...";

  cantidadVisible += CANTIDAD_POR_PAGINA;

  try {
    if (modo === "explorar") {
      await traerMasDeLaApi();
    }
    mostrarSeries();
  } catch (error) {
    console.error(error);
    mostrarError("No se pudieron cargar más series.");
  } finally {
    loadMoreBtn.disabled = false;
    loadMoreSpinner.classList.add("d-none");
    loadMoreLabel.textContent = "Ver más series";
  }
});

retryBtn.addEventListener("click", function () {
  if (modo === "buscar") {
    buscarSeries(textoBusqueda);
  } else {
    cargarSeriesIniciales();
  }
});

cargarSeriesIniciales();
