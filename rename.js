const fs = require('fs');
const path = require('path');

const files = [
  'package.json',
  'rollup.config.js',
  'src/index.js',
  'src/styles.css',
  'demo/index.html',
  'README.md'
];

files.forEach(file => {
  const filePath = path.join(__dirname, file);
  if (fs.existsSync(filePath)) {
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Replace exact case
    content = content.replace(/Rollinn/g, 'SkelKit');
    content = content.replace(/rollinn/g, 'skelkit');
    content = content.replace(/ROLLINN/g, 'SKELKIT');
    
    fs.writeFileSync(filePath, content);
    console.log(`Updated ${file}`);
  }
});
