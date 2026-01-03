#!/usr/bin/env node

/**
 * Script to parse routes.md and generate Postman collection
 * Run: node generate-postman-collection.js
 */

const fs = require('fs');
const path = require('path');

// Read the routes.md file
const routesFile = path.join(__dirname, 'routes.md');
const content = fs.readFileSync(routesFile, 'utf8');

// Parse the markdown content
function parseRoutes(content) {
  const lines = content.split('\n');
  const collection = {
    info: {
      name: "Greedhunter Academy API",
      description: "Complete API collection for Greedhunter Academy backend",
      schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
    },
    item: [],
    variable: [
      {
        key: "base_url",
        value: "http://localhost:5000/api",
        type: "string"
      },
      {
        key: "token",
        value: "",
        type: "string"
      },
      {
        key: "admin_token",
        value: "",
        type: "string"
      }
    ]
  };

  let currentFolder = null;
  let currentRequest = null;
  let inCodeBlock = false;
  let codeBlockType = '';
  let codeBlockContent = '';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    // Check for main section headers (## 1. Authentication Routes)
    if (line.startsWith('## ') && line.includes('Routes')) {
      const folderName = line.split('`')[1].replace('/', '').toUpperCase() + ' Routes';
      currentFolder = {
        name: folderName,
        item: []
      };
      collection.item.push(currentFolder);
      continue;
    }

    // Check for request headers (### 1.1 User Signup)
    if (line.startsWith('### ') && currentFolder) {
      const requestName = line.replace('### ', '');
      currentRequest = {
        name: requestName,
        request: {
          method: '',
          header: [
            {
              key: "Content-Type",
              value: "application/json"
            }
          ],
          url: {
            raw: "{{base_url}}",
            host: ["{{base_url}}"]
          }
        }
      };
      currentFolder.item.push(currentRequest);
      continue;
    }

    // Check for HTTP method and URL (**POST** `/auth/signup`)
    if (line.startsWith('**') && line.includes('**') && currentRequest) {
      const methodMatch = line.match(/\*\*(\w+)\*\*\s+`([^`]+)`/);
      if (methodMatch) {
        currentRequest.request.method = methodMatch[1];
        const endpoint = methodMatch[2];
        currentRequest.request.url.raw += endpoint;
        currentRequest.request.url.path = endpoint.split('/').filter(p => p);
      }
      continue;
    }

    // Check for headers section
    if (line === '**Headers:**' && currentRequest) {
      // Headers are usually standard, but we can add auth if needed
      continue;
    }

    // Check for Authorization header in headers block
    if (line.includes('Authorization: Bearer') && currentRequest) {
      const tokenType = line.includes('admin_token') ? 'admin_token' : 'token';
      currentRequest.request.header.push({
        key: "Authorization",
        value: `Bearer {{${tokenType}}}`
      });
    }

    // Check for code blocks
    if (line.startsWith('```json') || line.startsWith('```javascript')) {
      inCodeBlock = true;
      codeBlockType = line.replace('```', '');
      codeBlockContent = '';
      continue;
    }

    if (line === '```' && inCodeBlock) {
      inCodeBlock = false;

      if (codeBlockType === 'json' && currentRequest) {
        try {
          const jsonBody = JSON.parse(codeBlockContent.trim());
          currentRequest.request.body = {
            mode: "raw",
            raw: JSON.stringify(jsonBody, null, 2)
          };
        } catch (e) {
          // Not valid JSON, skip
        }
      }

      if (codeBlockType === 'javascript' && currentRequest) {
        currentRequest.event = [{
          listen: "test",
          script: {
            exec: [codeBlockContent.trim()],
            type: "text/javascript"
          }
        }];
      }

      codeBlockContent = '';
      continue;
    }

    if (inCodeBlock) {
      codeBlockContent += line + '\n';
    }

    // Check for query params
    if (line === '**Query Params:**' && currentRequest) {
      // Next lines might have query params
      const nextLine = lines[i + 1];
      if (nextLine && nextLine.startsWith('```')) {
        // Skip the code block marker
        i++;
        let queryString = '';
        while (i < lines.length && !lines[i].trim().startsWith('```')) {
          queryString += lines[i] + '\n';
          i++;
        }
        if (queryString.trim()) {
          currentRequest.request.url.raw += '?' + queryString.trim().replace(/\n/g, '&');
        }
      }
    }
  }

  return collection;
}

// Generate the collection
const collection = parseRoutes(content);

// Write to file
const outputPath = path.join(__dirname, 'greedhunter-academy-api.postman_collection.json');
fs.writeFileSync(outputPath, JSON.stringify(collection, null, 2));

console.log(`Postman collection generated: ${outputPath}`);
console.log('Import this file into Postman to get organized API requests.');