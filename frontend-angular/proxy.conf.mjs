// Where the Spring Boot API runs. The browser only ever calls /api on the Angular
// dev server, which proxies to the backend, so no CORS setup is needed.
const API_URL = process.env.JAZZ_KB_API_URL ?? 'http://localhost:8080';

export default {
  '/api': { target: API_URL, secure: false, changeOrigin: true },
};
