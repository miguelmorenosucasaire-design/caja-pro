async function testSync() {
    const res = await fetch('http://127.0.0.1:5000/api/sistema/sincronizar-excel', { method: 'POST' });
    const data = await res.json();
    console.log('Sync result:', data);
}
testSync();
