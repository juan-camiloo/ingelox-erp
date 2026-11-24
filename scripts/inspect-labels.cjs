const fs = require('fs');
const files = [
  'src/pages/QuotationCreatePage.tsx',
  'src/pages/InstructionCreatePage.tsx',
  'src/pages/ShipmentCreatePage.tsx',
  'src/pages/AwbCreatePage.tsx',
  'src/pages/BlCreatePage.tsx',
  'src/pages/ThirdPartiesPage.tsx'
];

files.forEach(f => {
  console.log('\n=== FILE: ' + f + ' ===');
  const content = fs.readFileSync(f, 'utf8');
  const lines = content.split('\n');
  lines.forEach((line, idx) => {
    if (line.includes('className="erp-label')) {
      console.log(`L${idx+1}: ${line.trim()}`);
    }
  });
});
