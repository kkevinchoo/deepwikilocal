const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const fs = require('fs').promises;
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('dist'));

// Verificar y cargar OpenAI
let openai;
try {
  const { OpenAI } = require('openai');
  
  if (!process.env.OPENAI_API_KEY) {
    console.warn('⚠ ADVERTENCIA: OPENAI_API_KEY no está configurada. El chat no funcionará.');
    console.warn('  Por favor, copia .env.example a .env y configura tu clave de OpenAI');
  } else {
    openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
    console.log('✓ OpenAI configurada correctamente');
  }
} catch (error) {
  console.error('❌ Error configurando OpenAI:', error.message);
}

class ChatService {
  constructor() {
    this.documentationData = null;
    this.loadDocumentation();
  }
  
  async loadDocumentation() {
    try {
      const indexPath = path.join(__dirname, 'dist', 'index.json');
      const content = await fs.readFile(indexPath, 'utf8');
      this.documentationData = JSON.parse(content);
      console.log('✓ Documentación cargada para el chat');
    } catch (error) {
      console.warn('⚠ No se pudo cargar la documentación:', error.message);
    }
  }
  
  searchRelevantContent(question) {
    if (!this.documentationData) return null;
    
    const lowerQuestion = question.toLowerCase();
    const results = {
      projectInfo: this.documentationData.project,
      relevantFiles: [],
      relevantFunctions: [],
      relevantClasses: [],
      relevantModules: [],
      architecturalInfo: this.documentationData.project.architecture,
      technicalStack: this.documentationData.project.technicalStack,
      codeQuality: this.documentationData.project.codeQuality,
      complexity: this.documentationData.project.complexity
    };
    
    // Buscar en archivos
    this.documentationData.files.forEach(file => {
      const searchText = `${file.path} ${file.name} ${file.summary?.description || ''} ${file.purpose?.join(' ') || ''} ${file.patterns?.join(' ') || ''}`.toLowerCase();
      if (this.matchesQuery(searchText, lowerQuestion)) {
        results.relevantFiles.push(file);
      }
      
      // Buscar funciones relacionadas
      file.functions?.forEach(func => {
        if (func.toLowerCase().includes(lowerQuestion) || 
            lowerQuestion.includes(func.toLowerCase())) {
          results.relevantFunctions.push({ 
            function: func, 
            file: file.path, 
            purpose: file.purpose?.[0] || 'Unknown',
            complexity: file.complexity?.cyclomaticComplexity || 1
          });
        }
      });
      
      // Buscar clases relacionadas
      file.classes?.forEach(cls => {
        if (cls.toLowerCase().includes(lowerQuestion) || 
            lowerQuestion.includes(cls.toLowerCase())) {
          results.relevantClasses.push({ 
            class: cls, 
            file: file.path,
            purpose: file.purpose?.[0] || 'Unknown',
            patterns: file.patterns || []
          });
        }
      });
    });
    
    // Buscar en módulos
    Object.values(this.documentationData.modules).forEach(module => {
      const moduleText = `${module.name} ${module.files.map(f => f.name).join(' ')}`.toLowerCase();
      if (this.matchesQuery(moduleText, lowerQuestion)) {
        results.relevantModules.push(module);
      }
    });
    
    // Buscar información arquitectónica relevante
    if (lowerQuestion.includes('arquitectura') || lowerQuestion.includes('architecture') || 
        lowerQuestion.includes('patrón') || lowerQuestion.includes('pattern') ||
        lowerQuestion.includes('estructura') || lowerQuestion.includes('structure')) {
      results.architecturalInfo = this.documentationData.project.architecture;
    }
    
    // Buscar información de stack técnico
    if (lowerQuestion.includes('tecnología') || lowerQuestion.includes('technology') ||
        lowerQuestion.includes('framework') || lowerQuestion.includes('librería') ||
        lowerQuestion.includes('library') || lowerQuestion.includes('dependencia')) {
      results.technicalStack = this.documentationData.project.technicalStack;
    }
    
    // Buscar información de calidad
    if (lowerQuestion.includes('calidad') || lowerQuestion.includes('quality') ||
        lowerQuestion.includes('complejidad') || lowerQuestion.includes('complexity') ||
        lowerQuestion.includes('mantenimiento') || lowerQuestion.includes('maintenance')) {
      results.codeQuality = this.documentationData.project.codeQuality;
      results.complexity = this.documentationData.project.complexity;
    }
    
    return results;
  }
  
  matchesQuery(text, query) {
    const queryWords = query.split(' ').filter(word => word.length > 2);
    return queryWords.some(word => text.includes(word));
  }
  
  formatContextForAI(relevantContent, question) {
    if (!relevantContent) return question;
    
    let context = `Información del proyecto "${relevantContent.projectInfo.name}":\n`;
    context += `Descripción: ${relevantContent.projectInfo.description}\n`;
    context += `Versión: ${relevantContent.projectInfo.version}\n`;
    context += `Estadísticas: ${relevantContent.projectInfo.statistics.totalFiles} archivos, `;
    context += `${relevantContent.projectInfo.statistics.functionsCount} funciones, `;
    context += `${relevantContent.projectInfo.statistics.classesCount} clases\n\n`;
    
    // Información arquitectónica
    if (relevantContent.architecturalInfo) {
      context += "ARQUITECTURA DEL PROYECTO:\n";
      context += `- Patrón dominante: ${relevantContent.architecturalInfo.dominantPattern}\n`;
      context += `- Patrones de diseño: ${relevantContent.architecturalInfo.designPatterns.join(', ')}\n`;
      context += `- Capas arquitectónicas: ${relevantContent.architecturalInfo.architecturalLayers.join(', ')}\n`;
      if (relevantContent.architecturalInfo.recommendation.length > 0) {
        context += `- Recomendaciones: ${relevantContent.architecturalInfo.recommendation.join('; ')}\n`;
      }
      context += "\n";
    }
    
    // Stack técnico
    if (relevantContent.technicalStack) {
      context += "STACK TÉCNICO:\n";
      context += `- Frameworks: ${relevantContent.technicalStack.frameworks.join(', ')}\n`;
      context += `- Principales librerías: ${relevantContent.technicalStack.libraries.slice(0, 5).join(', ')}\n`;
      context += `- Bases de datos: ${relevantContent.technicalStack.databases.join(', ')}\n`;
      context += `- Herramientas: ${relevantContent.technicalStack.tools.join(', ')}\n`;
      context += "\n";
    }
    
    // Calidad y complejidad
    if (relevantContent.codeQuality) {
      context += "CALIDAD DEL CÓDIGO:\n";
      context += `- Puntuación general: ${relevantContent.codeQuality.overallScore}/100\n`;
      context += `- Cobertura de documentación: ${relevantContent.codeQuality.documentationCoverage}%\n`;
      context += `- Complejidad promedio: ${relevantContent.codeQuality.averageComplexity}\n`;
      context += `- Índice de mantenibilidad: ${relevantContent.codeQuality.maintainabilityIndex}\n`;
      if (relevantContent.codeQuality.recommendations.length > 0) {
        context += `- Recomendaciones: ${relevantContent.codeQuality.recommendations.join('; ')}\n`;
      }
      context += "\n";
    }
    
    if (relevantContent.complexity) {
      context += "COMPLEJIDAD DEL PROYECTO:\n";
      context += `- Nivel: ${relevantContent.complexity.level}\n`;
      context += `- Complejidad total: ${relevantContent.complexity.totalComplexity}\n`;
      context += `- Complejidad promedio: ${relevantContent.complexity.averageComplexity}\n`;
      if (relevantContent.complexity.hotspots.length > 0) {
        context += `- Archivos más complejos: ${relevantContent.complexity.hotspots.slice(0, 3).map(h => `${h.path} (${h.complexity})`).join(', ')}\n`;
      }
      context += "\n";
    }
    
    if (relevantContent.relevantFiles.length > 0) {
      context += "Archivos relevantes:\n";
      relevantContent.relevantFiles.slice(0, 5).forEach(file => {
        context += `- ${file.path}:\n`;
        context += `  Propósito: ${file.purpose?.join(', ') || 'Sin especificar'}\n`;
        context += `  Descripción: ${file.summary?.description || 'Sin descripción'}\n`;
        if (file.patterns?.length > 0) {
          context += `  Patrones: ${file.patterns.join(', ')}\n`;
        }
        if (file.complexity) {
          context += `  Complejidad: ${file.complexity.cyclomaticComplexity} (Mantenibilidad: ${Math.round(file.complexity.maintainabilityIndex)})\n`;
        }
        if (file.functions?.length > 0) {
          context += `  Funciones: ${file.functions.slice(0, 3).join(', ')}\n`;
        }
        if (file.classes?.length > 0) {
          context += `  Clases: ${file.classes.slice(0, 3).join(', ')}\n`;
        }
        if (file.apiEndpoints?.length > 0) {
          context += `  API Endpoints: ${file.apiEndpoints.slice(0, 3).map(ep => `${ep.method} ${ep.path}`).join(', ')}\n`;
        }
      });
      context += "\n";
    }
    
    if (relevantContent.relevantFunctions.length > 0) {
      context += "Funciones relevantes:\n";
      relevantContent.relevantFunctions.slice(0, 10).forEach(item => {
        context += `- ${item.function} (en ${item.file}) - Propósito: ${item.purpose}, Complejidad: ${item.complexity}\n`;
      });
      context += "\n";
    }
    
    if (relevantContent.relevantClasses.length > 0) {
      context += "Clases relevantes:\n";
      relevantContent.relevantClasses.slice(0, 10).forEach(item => {
        context += `- ${item.class} (en ${item.file}) - Propósito: ${item.purpose}\n`;
        if (item.patterns.length > 0) {
          context += `  Patrones: ${item.patterns.join(', ')}\n`;
        }
      });
      context += "\n";
    }
    
    if (relevantContent.relevantModules.length > 0) {
      context += "Módulos relevantes:\n";
      relevantContent.relevantModules.forEach(module => {
        context += `- ${module.name}: ${module.files.length} archivos\n`;
        context += `  Funciones: ${module.functions.length}, Clases: ${module.classes.length}\n`;
      });
      context += "\n";
    }
    
    context += `Pregunta del usuario: ${question}\n\n`;
    context += "INSTRUCCIONES PARA LA RESPUESTA:\n";
    context += "- Responde de manera clara y específica basándote en la información del proyecto proporcionada\n";
    context += "- Incluye detalles técnicos relevantes como arquitectura, patrones, complejidad cuando sea apropiado\n";
    context += "- Si mencionas archivos específicos, incluye su propósito y características\n";
    context += "- Proporciona recomendaciones prácticas cuando sea posible\n";
    context += "- Si no tienes suficiente información, menciona qué detalles específicos del código serían útiles\n";
    context += "- Usa un tono profesional pero accesible\n";
    
    return context;
  }
  
  async processQuestion(question) {
    if (!openai) {
      throw new Error('OpenAI no está configurada. Verifica que OPENAI_API_KEY esté establecida en el archivo .env');
    }
    
    // Buscar contenido relevante
    const relevantContent = this.searchRelevantContent(question);
    const contextualPrompt = this.formatContextForAI(relevantContent, question);
    
    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: "Eres un asistente experto en documentación de código. Tu trabajo es responder preguntas sobre proyectos de software basándote en la información que se te proporciona. Responde de manera clara, técnica pero accesible, y siempre menciona los archivos o componentes específicos cuando sea relevante. Si la información no es suficiente, sugiere qué información adicional sería útil."
          },
          {
            role: "user",
            content: contextualPrompt
          }
        ],
        max_tokens: 1000,
        temperature: 0.7
      });
      
      return completion.choices[0].message.content;
    } catch (error) {
      console.error('Error llamando a OpenAI:', error);
      throw new Error(`Error procesando la pregunta: ${error.message}`);
    }
  }
}

// Inicializar servicio de chat
const chatService = new ChatService();

// Ruta principal
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// API endpoint para el chat
app.post('/api/chat', async (req, res) => {
  const { question } = req.body;
  
  if (!question || typeof question !== 'string') {
    return res.status(400).json({
      success: false,
      error: 'Pregunta no válida'
    });
  }
  
  try {
    const response = await chatService.processQuestion(question.trim());
    
    res.json({
      success: true,
      response: response,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error en /api/chat:', error);
    
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Endpoint para obtener información del proyecto
app.get('/api/project-info', (req, res) => {
  if (chatService.documentationData) {
    res.json({
      success: true,
      data: {
        project: chatService.documentationData.project,
        modules: Object.keys(chatService.documentationData.modules),
        fileCount: chatService.documentationData.files.length
      }
    });
  } else {
    res.status(404).json({
      success: false,
      error: 'No hay documentación cargada. Ejecuta primero: node cli.js generate <proyecto>'
    });
  }
});

// Manejo de errores
app.use((err, req, res, next) => {
  console.error('Error del servidor:', err);
  res.status(500).json({
    success: false,
    error: 'Error interno del servidor'
  });
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`🚀 DeepWiki-Local ejecutándose en http://localhost:${PORT}`);
  
  if (!openai) {
    console.log('\n⚠ CONFIGURACIÓN REQUERIDA:');
    console.log('1. Copia .env.example a .env');
    console.log('2. Agrega tu OPENAI_API_KEY al archivo .env');
    console.log('3. Ejecuta: node cli.js generate <ruta-del-proyecto>');
    console.log('4. Reinicia el servidor\n');
  }
  
  // Verificar si existe documentación
  const fs = require('fs');
  const distPath = path.join(__dirname, 'dist', 'index.json');
  
  if (!fs.existsSync(distPath)) {
    console.log('\n📝 GENERAR DOCUMENTACIÓN:');
    console.log('Para empezar, genera documentación de un proyecto:');
    console.log('node cli.js generate <ruta-del-proyecto>');
    console.log('Ejemplo: node cli.js generate .\n');
  }
});

module.exports = app;