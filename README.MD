# DeepWiki-Local 🧠

Generador de documentación automática para proyectos de software con chat interactivo impulsado por IA.

## ✨ Características

- 📁 **Análisis automático**: Escanea y analiza tu código fuente
- 🚫 **Filtrado inteligente**: Usa `.wikiignore` para ignorar archivos irrelevantes
- 📊 **Documentación completa**: Genera resúmenes globales y por módulos
- 💬 **Chat interactivo**: Pregunta sobre tu código usando IA
- 🌐 **Interfaz web moderna**: Dashboard estático con diseño responsive
- 🔍 **Búsqueda semántica**: Encuentra información relevante automáticamente

## 🚀 Instalación rápida

1. **Clona e instala dependencias**:
```bash
git clone <repository-url>
cd deepwiki-local
npm install
```

2. **Configura OpenAI**:
```bash
cp .env.example .env
# Edita .env y agrega tu OPENAI_API_KEY
```

3. **Genera documentación**:
```bash
node cli.js generate ./tu-proyecto
```

4. **Inicia el servidor**:
```bash
npm start
```

5. **Abre en el navegador**: http://localhost:3000

## 📋 Requisitos

- Node.js 20+
- Clave API de OpenAI
- Proyecto de software para analizar

## 🛠️ Uso

### Generar documentación

```bash
# Analizar proyecto actual
node cli.js generate .

# Analizar proyecto específico
node cli.js generate /ruta/a/tu/proyecto

# Analizar con configuración personalizada
echo "*.test.js" >> .wikiignore
node cli.js generate ./mi-app
```

### Configurar filtros (.wikiignore)

Crea un archivo `.wikiignore` en la raíz del proyecto a analizar:

```
node_modules/
.git/
*.log
.env
dist/
coverage/
*.test.js
*.spec.js
```

### Iniciar servidor de desarrollo

```bash
npm run dev
# o
npm start
```

## 🏗️ Arquitectura

```
deepwiki-local/
├── cli.js              # Generador de documentación
├── server.js            # Servidor Express + API
├── .wikiignore         # Archivos a ignorar
├── .env.example        # Configuración de ejemplo
└── dist/               # Documentación generada
    ├── index.html      # Interfaz web
    └── index.json      # Datos del proyecto
```

## 🔧 Configuración

### Variables de entorno (.env)

```env
OPENAI_API_KEY=tu_clave_aqui
PORT=3000
```

### Lenguajes soportados

- JavaScript (.js, .jsx)
- TypeScript (.ts, .tsx)
- Python (.py)
- Java (.java)
- C/C++ (.c, .cpp, .h)
- C# (.cs)
- PHP (.php)
- Ruby (.rb)
- Go (.go)
- Rust (.rs)
- Markdown (.md)

## 💡 Funcionalidades del Chat

El asistente IA puede responder preguntas sobre:

- 🔍 **Funciones y clases**: "¿Qué hace la función `processData`?"
- 🏗️ **Arquitectura**: "¿Cómo está estructurado este proyecto?"
- 📦 **Dependencias**: "¿Qué librerías usa este proyecto?"
- 💡 **Mejoras**: "¿Cómo puedo optimizar este código?"
- 🐛 **Debugging**: "¿Dónde podría estar el problema en este módulo?"

## 🎯 Ejemplos de uso

### Análisis de proyecto React

```bash
# Configurar filtros para React
echo -e "node_modules/\nbuild/\n*.test.js\n.env.local" > .wikiignore

# Generar documentación
node cli.js generate ./mi-app-react

# Iniciar servidor
npm start
```

### Análisis de API Node.js

```bash
# Ignorar archivos específicos de Node.js
echo -e "node_modules/\nlogs/\n*.log\n.env" > .wikiignore

# Generar y servir
node cli.js generate ./mi-api
npm start
```

## 🤝 Contribuir

1. Fork el repositorio
2. Crea una rama: `git checkout -b feature/nueva-funcionalidad`
3. Commit: `git commit -am 'Agregar nueva funcionalidad'`
4. Push: `git push origin feature/nueva-funcionalidad`
5. Crea Pull Request

## 📄 Licencia

ISC License - ve [LICENSE](LICENSE) para más detalles.

## 🆘 Troubleshooting

### Error: "OPENAI_API_KEY no está configurada"
- Copia `.env.example` a `.env`
- Agrega tu clave API de OpenAI

### Error: "No se encontró documentación"
- Ejecuta primero: `node cli.js generate <proyecto>`
- Verifica que el directorio existe

### El chat no responde
- Verifica tu clave OpenAI
- Revisa la consola del servidor para errores
- Asegúrate que hay archivos analizados

### Archivos no deseados en el análisis
- Edita `.wikiignore` en el proyecto a analizar
- Vuelve a ejecutar `node cli.js generate`

---

**¡Hecho con ❤️ para mejorar la documentación de código!**