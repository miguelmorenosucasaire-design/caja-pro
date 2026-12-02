// Test multi-select logic
function parseAndToggle(currentVal, newItem) {
  let items = currentVal ? currentVal.split(',').map(s => s.trim()).filter(Boolean) : [];
  const idx = items.findIndex(it => it.toLowerCase() === newItem.toLowerCase());
  if (idx !== -1) {
    items.splice(idx, 1);
  } else {
    items.push(newItem);
  }
  return items;
}

let text = '';
text = parseAndToggle(text, 'Módulo 1 y Módulo 2').join(', ');
console.log('After M1 y M2:', text);

text = parseAndToggle(text, 'Certificado de Estudios').join(', ');
console.log('After + Certificado:', text);

text = parseAndToggle(text, 'FUT').join(', ');
console.log('After + FUT:', text);

text = parseAndToggle(text, 'Certificado de Estudios').join(', ');
console.log('After toggle off Certificado:', text);
