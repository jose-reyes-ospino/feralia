/** Spooky Spanish words for recovery phrases. ASCII only, so they are easy to type. 6 words ≈ 46 bits. */
export const WORDS = [
  "niebla", "cuervo", "farol", "luna", "cripta", "vela", "ceniza", "sombra", "bruma", "hueso",
  "susurro", "lapida", "campana", "reloj", "espejo", "polilla", "musgo", "tizon", "carbon", "humo",
  "aullido", "ataud", "linterna", "calabaza", "escoba", "caldero", "pocion", "hechizo", "conjuro", "runa",
  "llave", "candado", "puerta", "pasillo", "sotano", "desvan", "torre", "campanario", "capilla", "panteon",
  "ciprés", "sauce", "zarza", "espina", "raiz", "hongo", "helecho", "liquen", "ortiga", "cardo",
  "lechuza", "buho", "murcielago", "arana", "polvo", "telarana", "gusano", "sapo", "rana", "serpiente",
  "lobo", "zorro", "gato", "rata", "topo", "cuervo", "grajo", "urraca", "paloma", "halcon",
  "pluma", "ala", "pico", "garra", "nido", "jaula", "anilla", "carta", "sello", "tinta",
  "pergamino", "papiro", "pluma", "lacre", "sobre", "mapa", "brujula", "faro", "muelle", "barca",
  "remo", "ancla", "marea", "ola", "rio", "pantano", "laguna", "pozo", "fuente", "cueva",
  "colina", "valle", "monte", "risco", "abismo", "grieta", "piedra", "roca", "ruina", "muro",
  "ventana", "cortina", "alfombra", "baul", "cofre", "moneda", "anillo", "collar", "medalla", "corona",
  "trono", "espada", "escudo", "lanza", "arco", "flecha", "daga", "hacha", "martillo", "clavo",
  "cadena", "cuerda", "nudo", "hilo", "aguja", "dedal", "tijera", "rueca", "telar", "lana",
  "seda", "terciopelo", "encaje", "velo", "capa", "sombrero", "guante", "bota", "hebilla", "boton",
  "otono", "invierno", "escarcha", "nieve", "granizo", "trueno", "rayo", "tormenta", "viento", "lluvia",
  "ocaso", "alba", "medianoche", "eclipse", "cometa", "estrella", "orbita", "planeta", "abeto", "roble",
];

/** Unique list (a few words repeat above for flavour; we drop them). */
export const PHRASE_WORDS = [...new Set(WORDS.map((w) => w.normalize("NFD").replace(/[\u0300-\u036f]/g, "")))];
