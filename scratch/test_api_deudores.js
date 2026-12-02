async function testDeudores() {
    const res = await fetch('http://127.0.0.1:5000/api/deudores');
    const data = await res.json();
    console.log('Status:', res.status);
    console.log('Count:', data.length);
    console.log(data);
}
testDeudores();
