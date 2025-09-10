#!/usr/bin/env node

const fs = require('fs').promises;
const path = require('path');

class DeepWikiGenerator {
  constructor() {
    this.ignorePaths = new Set();
    this.supportedExtensions = ['.js', '.php', '.ts', '.jsx', '.tsx', '.vue', '.py', '.java', '.cpp', '.c', '.h', '.cs', '.php', '.rb', '.go', '.rs', '.md'];
  }

  async loadIgnoreFile(projectPath) {
    const ignorePath = path.join(projectPath, '.wikiignore');
    try {
      const content = await fs.readFile(ignorePath, 'utf8');
      const lines = content.split('\n')
        .map(line => line.trim())
        .filter(line => line && !line.startsWith('#'));
      
      lines.forEach(pattern => {
        this.ignorePaths.add(pattern);
      });
      
      console.log(`✓ Cargado .wikiignore con ${lines.length} reglas`);
    } catch (error) {
      console.log('⚠ No se encontró .wikiignore, usando configuración por defecto');
      // Cargar ignorados por defecto
      [
        'node_modules/',
        '.git/',
        '.env',
        '*.log',
        '.DS_Store',
        'package-lock.json',
        'dist/',
        'build/',
        'coverage/'
      ].forEach(pattern => this.ignorePaths.add(pattern));
    }
  }

  shouldIgnore(filePath, basePath) {
    const relativePath = path.relative(basePath, filePath);
    
    for (const pattern of this.ignorePaths) {
      if (pattern.endsWith('/')) {
        // Directorio
        if (relativePath.startsWith(pattern) || relativePath.includes(`/${pattern}`)) {
          return true;
        }
      } else if (pattern.includes('*')) {
        // Patrón con wildcard
        const regex = new RegExp(pattern.replace('*', '.*'));
        if (regex.test(relativePath)) {
          return true;
        }
      } else {
        // Archivo específico
        if (relativePath === pattern || relativePath.endsWith(`/${pattern}`)) {
          return true;
        }
      }
    }
    
    return false;
  }

  async scanDirectory(dirPath, basePath) {
    const files = [];
    
    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        
        if (this.shouldIgnore(fullPath, basePath)) {
          continue;
        }
        
        if (entry.isDirectory()) {
          const subFiles = await this.scanDirectory(fullPath, basePath);
          files.push(...subFiles);
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name);
          if (this.supportedExtensions.includes(ext)) {
            files.push(fullPath);
          }
        }
      }
    } catch (error) {
      console.error(`Error escaneando directorio ${dirPath}:`, error.message);
    }
    
    return files;
  }

  async analyzeFile(filePath, basePath) {
    try {
      const content = await fs.readFile(filePath, 'utf8');
      const relativePath = path.relative(basePath, filePath);
      const ext = path.extname(filePath);
      const lines = content.split('\n');
      
      // Análisis básico del archivo
      const analysis = {
        path: relativePath,
        name: path.basename(filePath),
        extension: ext,
        size: content.length,
        lines: lines.length,
        functions: this.extractFunctions(content, ext),
        classes: this.extractClasses(content, ext),
        imports: this.extractImports(content, ext),
        comments: this.extractComments(content, ext),
        summary: this.generateFileSummary(content, relativePath)
      };
      
      return analysis;
    } catch (error) {
      console.error(`Error analizando archivo ${filePath}:`, error.message);
      return null;
    }
  }

  extractFunctions(content, ext) {
    const functions = [];
    const lines = content.split('\n');
    
    // Patrones para diferentes lenguajes
    const patterns = {
      '.js': /function\s+(\w+)\s*\([^)]*\)|const\s+(\w+)\s*=\s*\([^)]*\)\s*=>|(\w+)\s*:\s*function/g,
      '.ts': /function\s+(\w+)\s*\([^)]*\)|const\s+(\w+)\s*=\s*\([^)]*\)\s*=>|(\w+)\s*:\s*function|(\w+)\([^)]*\)\s*:\s*\w+\s*{/g,
      '.jsx': /function\s+(\w+)\s*\([^)]*\)|const\s+(\w+)\s*=\s*\([^)]*\)\s*=>|(\w+)\s*:\s*function/g,
      '.tsx': /function\s+(\w+)\s*\([^)]*\)|const\s+(\w+)\s*=\s*\([^)]*\)\s*=>|(\w+)\s*:\s*function|(\w+)\([^)]*\)\s*:\s*\w+\s*{/g,
      '.py': /def\s+(\w+)\s*\([^)]*\):/g,
      '.java': /(public|private|protected)?\s*(static)?\s*\w+\s+(\w+)\s*\([^)]*\)/g,
      '.cpp': /\w+\s+(\w+)\s*\([^)]*\)\s*{/g,
      '.c': /\w+\s+(\w+)\s*\([^)]*\)\s*{/g
    };
    
    const pattern = patterns[ext];
    if (pattern) {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const funcName = match[1] || match[2] || match[3] || match[4];
        if (funcName) {
          functions.push(funcName);
        }
      }
    }
    
    return functions;
  }

  extractClasses(content, ext) {
    const classes = [];
    
    const patterns = {
      '.js': /class\s+(\w+)/g,
      '.ts': /class\s+(\w+)/g,
      '.jsx': /class\s+(\w+)/g,
      '.tsx': /class\s+(\w+)/g,
      '.py': /class\s+(\w+)/g,
      '.java': /(public|private)?\s*class\s+(\w+)/g,
      '.cpp': /class\s+(\w+)/g,
      '.cs': /(public|private|internal)?\s*class\s+(\w+)/g
    };
    
    const pattern = patterns[ext];
    if (pattern) {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const className = match[1] || match[2];
        if (className) {
          classes.push(className);
        }
      }
    }
    
    return classes;
  }

  extractImports(content, ext) {
    const imports = [];
    
    const patterns = {
      '.js': /import\s+.+\s+from\s+['"`]([^'"`]+)['"`]|require\s*\(\s*['"`]([^'"`]+)['"`]\s*\)/g,
      '.ts': /import\s+.+\s+from\s+['"`]([^'"`]+)['"`]|require\s*\(\s*['"`]([^'"`]+)['"`]\s*\)/g,
      '.jsx': /import\s+.+\s+from\s+['"`]([^'"`]+)['"`]|require\s*\(\s*['"`]([^'"`]+)['"`]\s*\)/g,
      '.tsx': /import\s+.+\s+from\s+['"`]([^'"`]+)['"`]|require\s*\(\s*['"`]([^'"`]+)['"`]\s*\)/g,
      '.py': /from\s+(\w+)|import\s+(\w+)/g
    };
    
    const pattern = patterns[ext];
    if (pattern) {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const importName = match[1] || match[2];
        if (importName) {
          imports.push(importName);
        }
      }
    }
    
    return imports;
  }

  extractComments(content, ext) {
    const comments = [];
    const lines = content.split('\n');
    
    lines.forEach((line, index) => {
      const trimmed = line.trim();
      if (ext === '.py' && trimmed.startsWith('#')) {
        comments.push({ line: index + 1, content: trimmed.substring(1).trim() });
      } else if (['.js', '.ts', '.jsx', '.tsx', '.java', '.cpp', '.c', '.cs'].includes(ext)) {
        if (trimmed.startsWith('//')) {
          comments.push({ line: index + 1, content: trimmed.substring(2).trim() });
        } else if (trimmed.startsWith('/*') && trimmed.endsWith('*/')) {
          comments.push({ line: index + 1, content: trimmed.substring(2, trimmed.length - 2).trim() });
        }
      }
    });
    
    return comments;
  }

  generateFileSummary(content, filePath) {
    const lines = content.split('\n');
    const firstFewLines = lines.slice(0, 10).join('\n');
    
    // Buscar comentarios de documentación al inicio del archivo
    const docComments = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('#') || trimmed.startsWith('/*')) {
        docComments.push(trimmed);
      } else if (trimmed !== '') {
        break;
      }
    }
    
    return {
      description: docComments.length > 0 ? docComments.join(' ').substring(0, 200) + '...' : `Archivo ${filePath}`,
      preview: firstFewLines.substring(0, 300) + (firstFewLines.length > 300 ? '...' : '')
    };
  }

  async generateProjectSummary(analyses, projectPath) {
    const packageJsonPath = path.join(projectPath, 'package.json');
    let projectInfo = {};
    
    try {
      const packageContent = await fs.readFile(packageJsonPath, 'utf8');
      projectInfo = JSON.parse(packageContent);
    } catch (error) {
      console.log('⚠ No se encontró package.json o no es válido');
    }
    
    const totalFiles = analyses.length;
    const totalLines = analyses.reduce((sum, analysis) => sum + (analysis?.lines || 0), 0);
    const extensions = [...new Set(analyses.map(a => a?.extension).filter(Boolean))];
    const allFunctions = analyses.flatMap(a => a?.functions || []);
    const allClasses = analyses.flatMap(a => a?.classes || []);
    
    return {
      name: projectInfo.name || path.basename(projectPath),
      description: projectInfo.description || 'Proyecto de software',
      version: projectInfo.version || '1.0.0',
      author: projectInfo.author || 'Desconocido',
      dependencies: projectInfo.dependencies || {},
      devDependencies: projectInfo.devDependencies || {},
      scripts: projectInfo.scripts || {},
      statistics: {
        totalFiles,
        totalLines,
        extensions,
        functionsCount: allFunctions.length,
        classesCount: allClasses.length,
        topFunctions: allFunctions.slice(0, 10),
        topClasses: allClasses.slice(0, 10)
      },
      generatedAt: new Date().toISOString()
    };
  }

  async generateDocumentation(projectPath) {
    console.log(`🚀 Iniciando análisis del proyecto: ${projectPath}`);
    
    // Cargar archivo .wikiignore
    await this.loadIgnoreFile(projectPath);
    
    // Escanear todos los archivos
    console.log('📁 Escaneando archivos...');
    const files = await this.scanDirectory(projectPath, projectPath);
    console.log(`✓ Encontrados ${files.length} archivos para analizar`);
    
    // Analizar cada archivo
    console.log('🔍 Analizando archivos...');
    const analyses = [];
    for (const file of files) {
      const analysis = await this.analyzeFile(file, projectPath);
      if (analysis) {
        analyses.push(analysis);
      }
    }
    console.log(`✓ Analizados ${analyses.length} archivos exitosamente`);
    
    // Generar resumen del proyecto
    console.log('📊 Generando resumen del proyecto...');
    const projectSummary = await this.generateProjectSummary(analyses, projectPath);
    
    // Crear directorio de salida
    const distPath = path.join(process.cwd(), 'dist');
    await fs.mkdir(distPath, { recursive: true });
    
    // Generar JSON de índice
    const indexData = {
      project: projectSummary,
      files: analyses,
      modules: this.groupFilesByModule(analyses)
    };
    
    await fs.writeFile(path.join(distPath, 'index.json'), JSON.stringify(indexData, null, 2));
    console.log('✓ Generado index.json');
    
    // Generar HTML estático
    await this.generateHTML(indexData, distPath);
    console.log('✓ Generado HTML estático');
    
    console.log(`🎉 Documentación generada exitosamente en: ${distPath}`);
    return indexData;
  }

  groupFilesByModule(analyses) {
    const modules = {};
    
    analyses.forEach(analysis => {
      const parts = analysis.path.split('/');
      const moduleName = parts.length > 1 ? parts[0] : 'root';
      
      if (!modules[moduleName]) {
        modules[moduleName] = {
          name: moduleName,
          files: [],
          functions: [],
          classes: []
        };
      }
      
      modules[moduleName].files.push(analysis);
      modules[moduleName].functions.push(...(analysis.functions || []));
      modules[moduleName].classes.push(...(analysis.classes || []));
    });
    
    return modules;
  }

  async generateHTML(indexData, distPath) {
    const html = `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>DeepWiki - ${indexData.project.name}</title>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <link href="https://cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/themes/prism-tomorrow.min.css" rel="stylesheet">
    <script src="https://cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/components/prism-core.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/plugins/autoloader/prism-autoloader.min.js"></script>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Inter', sans-serif;
            background: #f8f9fa;
            min-height: 100vh;
            color: #000;
        }
        
        .container {
            max-width: 1400px;
            margin: 0 auto;
            padding: 2rem;
        }
        
        .header {
            text-align: center;
            margin-bottom: 3rem;
            color: #000;
        }
        
        .header h1 {
            font-size: 3rem;
            font-weight: 700;
            margin-bottom: 0.5rem;
            text-shadow: none;
        }
        
        .header p {
            font-size: 1.2rem;
            opacity: 0.9;
        }
        
        .main-content {
            display: grid;
            grid-template-columns: 1fr 2fr 1fr;
            gap: 2rem;
            margin-bottom: 2rem;
        }
        
        .sidebar, .info-panel {
            background: #fff;
            border-radius: 16px;
            padding: 1.5rem;
            border: 1px solid #000;
            height: fit-content;
        }
        
        .chat-container {
            background: #fff;
            border-radius: 16px;
            border: 1px solid #000;
            display: flex;
            flex-direction: column;
            height: 600px;
        }
        
        .chat-header {
            padding: 1.5rem;
            border-bottom: 1px solid #000;
            background: #000;
            color: #fff;
            border-radius: 16px 16px 0 0;
        }
        
        .chat-messages {
            flex: 1;
            padding: 1rem;
            overflow-y: auto;
            scroll-behavior: smooth;
        }
        
        .message {
            margin-bottom: 1rem;
            padding: 0.75rem 1rem;
            border-radius: 12px;
            max-width: 80%;
            animation: fadeInUp 0.3s ease-out;
        }
        
        .message.user {
            background: #000;
            color: #fff;
            margin-left: auto;
        }
        
        .message.assistant {
            background: #f0f0f0;
            color: #000;
        }
        
        .message.loading {
            background: #f0f0f0;
            color: #666;
            font-style: italic;
        }
        
        .chat-input-container {
            padding: 1rem;
            border-top: 1px solid #000;
            background: #fff;
            border-radius: 0 0 16px 16px;
        }
        
        .chat-input {
            width: 100%;
            padding: 0.75rem 1rem;
            border: 1px solid #000;
            border-radius: 8px;
            font-size: 1rem;
            resize: none;
            max-height: 120px;
        }
        
        .chat-button {
            margin-top: 0.5rem;
            width: 100%;
            padding: 0.75rem;
            background: #000;
            color: #fff;
            border: 1px solid #000;
            border-radius: 8px;
            font-size: 1rem;
            cursor: pointer;
            transition: background 0.2s;
        }
        
        .chat-button:hover:not(:disabled) {
            background: #333;
        }
        
        .chat-button:disabled {
            background: #ccc;
            color: #666;
            cursor: not-allowed;
        }
        
        .section-title {
            font-size: 1.25rem;
            font-weight: 600;
            margin-bottom: 1rem;
            color: #000;
            border-bottom: 2px solid #000;
            padding-bottom: 0.5rem;
        }
        
        .module-item, .stat-item {
            padding: 0.75rem;
            background: #f0f0f0;
            border-radius: 8px;
            margin-bottom: 0.5rem;
            border-left: 4px solid #000;
        }
        
        .module-item h4 {
            font-weight: 600;
            margin-bottom: 0.25rem;
        }
        
        .module-item p {
            font-size: 0.875rem;
            color: #666;
        }
        
        .stat-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 0.5rem;
        }
        
        .stat-item {
            text-align: center;
            background: #000;
            color: #fff;
            border: none;
        }
        
        .stat-value {
            font-size: 1.5rem;
            font-weight: 700;
        }
        
        .stat-label {
            font-size: 0.75rem;
            opacity: 0.9;
        }
        
        @keyframes fadeInUp {
            from {
                opacity: 0;
                transform: translateY(10px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }
        
        @media (max-width: 1024px) {
            .main-content {
                grid-template-columns: 1fr;
                gap: 1rem;
            }
            
            .chat-container {
                order: 1;
            }
            
            .sidebar {
                order: 2;
            }
            
            .info-panel {
                order: 3;
            }
        }
        
        .typing-indicator {
            display: inline-block;
        }
        
        .typing-indicator::after {
            content: '';
            display: inline-block;
            width: 0;
            animation: typing 1.5s infinite;
        }
        
        @keyframes typing {
            0%, 50% { content: ''; }
            25% { content: '.'; }
            50% { content: '..'; }
            75% { content: '...'; }
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🧠 DeepWiki</h1>
            <p>Documentación inteligente para ${indexData.project.name}</p>
        </div>
        
        <div class="main-content">
            <!-- Sidebar con módulos -->
            <div class="sidebar">
                <h3 class="section-title">📁 Módulos</h3>
                ${Object.values(indexData.modules).map(module => `
                    <div class="module-item">
                        <h4>${module.name}</h4>
                        <p>${module.files.length} archivos • ${module.functions.length} funciones</p>
                    </div>
                `).join('')}
            </div>
            
            <!-- Chat central -->
            <div class="chat-container">
                <div class="chat-header">
                    <h3>💬 Chat con tu proyecto</h3>
                    <p style="margin-top: 0.5rem; opacity: 0.9; font-size: 0.9rem;">Pregunta sobre el código, arquitectura, funciones o cualquier aspecto del proyecto</p>
                </div>
                
                <div class="chat-messages" id="chatMessages">
                    <div class="message assistant">
                        ¡Hola! Soy tu asistente de documentación. Puedo responder preguntas sobre:
                        <br><br>
                        • 🔍 Funciones y clases del proyecto<br>
                        • 🏗️ Arquitectura y estructura<br>
                        • 📦 Dependencias y módulos<br>
                        • 💡 Sugerencias de mejora<br>
                        <br>
                        ¿Qué te gustaría saber sobre el proyecto?
                    </div>
                </div>
                
                <div class="chat-input-container">
                    <textarea 
                        id="chatInput" 
                        class="chat-input" 
                        placeholder="Pregunta sobre el proyecto..."
                        rows="2"
                    ></textarea>
                    <button id="sendButton" class="chat-button">Enviar</button>
                </div>
            </div>
            
            <!-- Panel de información -->
            <div class="info-panel">
                <h3 class="section-title">📊 Estadísticas</h3>
                <div class="stat-grid">
                    <div class="stat-item">
                        <div class="stat-value">${indexData.project.statistics.totalFiles}</div>
                        <div class="stat-label">Archivos</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-value">${indexData.project.statistics.totalLines.toLocaleString()}</div>
                        <div class="stat-label">Líneas</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-value">${indexData.project.statistics.functionsCount}</div>
                        <div class="stat-label">Funciones</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-value">${indexData.project.statistics.classesCount}</div>
                        <div class="stat-label">Clases</div>
                    </div>
                </div>
                
                <h3 class="section-title" style="margin-top: 1.5rem;">🔧 Tecnologías</h3>
                ${indexData.project.statistics.extensions.map(ext => `
                    <div class="module-item">
                        <h4>${ext}</h4>
                        <p>Archivos ${ext}</p>
                    </div>
                `).join('')}
            </div>
        </div>
    </div>

    <script>
        const chatMessages = document.getElementById('chatMessages');
        const chatInput = document.getElementById('chatInput');
        const sendButton = document.getElementById('sendButton');
        
        function addMessage(content, isUser = false) {
            const message = document.createElement('div');
            message.className = \`message \${isUser ? 'user' : 'assistant'}\`;
            message.innerHTML = content;
            chatMessages.appendChild(message);
            chatMessages.scrollTop = chatMessages.scrollHeight;
        }
        
        function addLoadingMessage() {
            const message = document.createElement('div');
            message.className = 'message loading';
            message.id = 'loadingMessage';
            message.innerHTML = '<span class="typing-indicator">Pensando</span>';
            chatMessages.appendChild(message);
            chatMessages.scrollTop = chatMessages.scrollHeight;
            return message;
        }
        
        function removeLoadingMessage() {
            const loading = document.getElementById('loadingMessage');
            if (loading) {
                loading.remove();
            }
        }
        
        async function sendMessage() {
            const question = chatInput.value.trim();
            if (!question) return;
            
            // Deshabilitar input
            sendButton.disabled = true;
            chatInput.disabled = true;
            
            // Agregar mensaje del usuario
            addMessage(question, true);
            chatInput.value = '';
            
            // Mostrar indicador de carga
            const loadingMessage = addLoadingMessage();
            
            try {
                const response = await fetch('/api/chat', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ question })
                });
                
                const data = await response.json();
                
                removeLoadingMessage();
                
                if (data.success) {
                    addMessage(data.response);
                } else {
                    addMessage('❌ Error: ' + (data.error || 'No se pudo procesar la pregunta'));
                }
            } catch (error) {
                removeLoadingMessage();
                addMessage('❌ Error de conexión: ' + error.message);
            } finally {
                sendButton.disabled = false;
                chatInput.disabled = false;
                chatInput.focus();
            }
        }
        
        sendButton.addEventListener('click', sendMessage);
        chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
            }
        });
        
        // Enfocar el input al cargar
        chatInput.focus();
    </script>
</body>
</html>`;
    
    await fs.writeFile(path.join(distPath, 'index.html'), html);
  }
}

// CLI main function
async function main() {
  const args = process.argv.slice(2);
  
  if (args.length < 2 || args[0] !== 'generate') {
    console.log('Uso: node cli.js generate <PATH>');
    console.log('Ejemplo: node cli.js generate ./mi-proyecto');
    process.exit(1);
  }
  
  const projectPath = path.resolve(args[1]);
  
  try {
    await fs.access(projectPath);
  } catch (error) {
    console.error(`❌ Error: El directorio ${projectPath} no existe`);
    process.exit(1);
  }
  
  const generator = new DeepWikiGenerator();
  try {
    await generator.generateDocumentation(projectPath);
  } catch (error) {
    console.error('❌ Error generando documentación:', error.message);
    process.exit(1);
  }
}

// Solo ejecutar main si este archivo es el principal
if (require.main === module) {
  main();
}

module.exports = { DeepWikiGenerator };