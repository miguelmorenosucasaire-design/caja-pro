const fs = require('fs');
const content = fs.readFileSync('scratch/exact_old_modal_clean.html', 'utf8');
const formIdx = content.indexOf('</form>');
console.log(content.slice(formIdx - 1500, formIdx + 100));
