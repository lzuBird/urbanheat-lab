'use strict';
const fs = require('node:fs');
const path = require('node:path');
const project = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(project, 'src', name), 'utf8');
const css = read('styles.css');
const js = ['model.js', 'strings.js', 'graphics.js', 'app.js'].map(read).join('\n\n');
const page = read('page.html')
  .replace('<!-- STYLE -->', () => '<style>\n' + css + '</style>')
  .replace('<!-- SCRIPT -->', () => '<noscript>This lab requires JavaScript.</noscript>\n<script>\n' + js + '</script>');
fs.writeFileSync(path.join(project, 'index.html'), page);
console.log('Built self-contained index.html');
