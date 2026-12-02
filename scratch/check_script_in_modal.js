const fs = require('fs');
const oldM = fs.readFileSync('scratch/old_modal.html', 'utf8');
console.log('Does old modal have <script>?', oldM.includes('<script>'));
console.log('Ends with:', oldM.slice(-100));
