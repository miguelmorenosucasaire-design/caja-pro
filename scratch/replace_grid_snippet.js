const fs = require('fs');
let html = fs.readFileSync('templates/index.html', 'utf8');

const startIdx = html.indexOf('id="grid-grupos"');
const endIdx = html.indexOf('id="vista-secciones-vacia"');

const newSnippet = `id="grid-grupos" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        <div class="col-span-3 text-center py-12 text-slate-400">Cargando secciones por grupo...</div>
                    </div>

                    <!-- Vista Tabla de Secciones y Grupos -->
                    <div id="contenedor-grupos-tabla" class="hidden bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden mt-4">
                        <div class="overflow-x-auto">
                            <table class="w-full text-left text-xs">
                                <thead class="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-extrabold uppercase text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-700">
                                    <tr>
                                        <th class="py-3 px-4">N°</th>
                                        <th class="py-3 px-4">Grupo / Sección</th>
                                        <th class="py-3 px-4">Carrera / Especialidad</th>
                                        <th class="py-3 px-4">Turno</th>
                                        <th class="py-3 px-4">Docente Encargado</th>
                                        <th class="py-3 px-4 text-center">Alumnos</th>
                                        <th class="py-3 px-4 text-right">Recaudación (S/.)</th>
                                        <th class="py-3 px-4 text-center">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody id="tabla-grupos-body" class="divide-y divide-slate-100 dark:divide-slate-800">
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                <!-- ESTADO VACÍO CUANDO NO HAY SECCIONES REGISTRADAS -->
                <div `;

html = html.substring(0, startIdx) + newSnippet + html.substring(endIdx + 'id="vista-secciones-vacia"'.length);
fs.writeFileSync('templates/index.html', html, 'utf8');
console.log('✔ Replaced grid and table snippet successfully!');
