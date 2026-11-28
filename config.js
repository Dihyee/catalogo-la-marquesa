/**
 * ARCHIVO DE CONFIGURACIÓN DE LA TIENDA Y CONEXIÓN EN LA NUBE
 * -----------------------------------------------------------
 * 1. Cambia WHATSAPP_NUMBER por el número real de la tienda (con indicativo 57 para Colombia).
 * 2. Cuando conectes Firebase o Supabase, pega aquí tus credenciales públicas (apiKey, projectId, etc.)
 *    y activa USE_CLOUD_BACKEND = true.
 */

const STORE_CONFIG = {
  STORE_NAME: "Mi Catálogo",
  WHATSAPP_NUMBER: "573148108581", // Indicativo 57 + número sin espacios ni '+'
  CURRENCY: "COP",

  // Cambia a true cuando conectes Firebase o Supabase
  USE_CLOUD_BACKEND: false,

  // Ejemplo de configuración para Firebase (reemplazar con los datos de tu consola Firebase)
  FIREBASE_CONFIG: {
    apiKey: "TU_API_KEY_AQUI",
    authDomain: "tu-proyecto.firebaseapp.com",
    projectId: "tu-proyecto",
    storageBucket: "tu-proyecto.appspot.com",
    messagingSenderId: "000000000000",
    appId: "1:000000000000:web:abcdef123456"
  }
};
