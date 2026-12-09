(() => {
  const SURVEY_KEY = 'kimita_survey_v1';
  const AB_KEY = 'kimita_ab_v1';
  const FINAL_KEY = 'kimita_final_task_v1';
  const questions = [
    ['UP1','Utilidad percibida','Esta tienda me ayudaría a encontrar productos que necesito.'],
    ['UP2','Utilidad percibida','Comprar en Kimita me permitiría ahorrar tiempo.'],
    ['FU1','Facilidad de uso percibida','Me resulta fácil encontrar un producto en Kimita.'],
    ['FU2','Facilidad de uso percibida','Entiendo los pasos necesarios para realizar una compra en Kimita.'],
    ['ED1','Expectativa de desempeño','Kimita me ayudaría a elegir una compra adecuada a mis necesidades.'],
    ['ED2','Expectativa de desempeño','La información disponible en Kimita me permitiría comparar productos antes de decidir.'],
    ['EE1','Expectativa de esfuerzo','Aprender a utilizar Kimita me resultaría sencillo.'],
    ['EE2','Expectativa de esfuerzo','Podría utilizar Kimita sin dedicar mucho esfuerzo a aprender cómo funciona.'],
    ['IS1','Influencia social','Las personas importantes para mí apoyarían que comprara en Kimita.'],
    ['IS2','Influencia social','Las personas cuya opinión valoro consideran que debería utilizar Kimita.'],
    ['CF1','Condiciones facilitadoras','Dispongo de dispositivo y conexión adecuados para utilizar Kimita.'],
    ['CF2','Condiciones facilitadoras','Sé dónde obtener ayuda si tengo dificultades para utilizar Kimita.'],
    ['IU1','Intención de uso','Tengo intención de utilizar Kimita para una próxima compra.'],
    ['IU2','Intención de uso','Consideraría Kimita entre mis opciones de compra durante los próximos tres meses.'],
  ];
  const dimensions = [
    ['Utilidad percibida',['UP1','UP2']],['Facilidad de uso percibida',['FU1','FU2']],['Expectativa de desempeño',['ED1','ED2']],['Expectativa de esfuerzo',['EE1','EE2']],['Influencia social',['IS1','IS2']],['Condiciones facilitadoras',['CF1','CF2']],['Intención de uso',['IU1','IU2']]
  ];
  const read = key => { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } };
  const write = (key,data) => localStorage.setItem(key,JSON.stringify(data));
  const escapeCSV = value => `"${String(value ?? '').replaceAll('"','""')}"`;
  const downloadCSV = (filename, rows) => {
    if (!rows.length) { alert('Todavía no hay registros para exportar.'); return; }
    const csv = rows.map(row => row.map(escapeCSV).join(';')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csv],{type:'text/csv;charset=utf-8;'}); const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=filename; a.click(); URL.revokeObjectURL(url);
  };
  const questionHost = document.querySelector('#questions');
  let activeDim = '';
  questions.forEach((q,index) => {
    if (q[1] !== activeDim) { activeDim=q[1]; const heading=document.createElement('h3'); heading.textContent=q[1]; heading.style.cssText="font:600 1.15rem 'Playfair Display',serif;color:#172D4C;margin:22px 0 8px"; questionHost.appendChild(heading); }
    const div=document.createElement('div'); div.style.cssText='padding:12px 0;border-bottom:1px solid #ddd5c6';
    const label=document.createElement('p'); label.innerHTML=`<strong>${q[0]}</strong> ${q[2]}`; label.style.margin='0 0 8px'; div.appendChild(label);
    const select=document.createElement('select'); select.className='form-control'; select.name=q[0]; select.required=true; select.setAttribute('aria-label',`${q[0]}: ${q[2]}`);
    select.innerHTML='<option value="">Selecciona una respuesta</option>'+[1,2,3,4,5].map(n=>`<option value="${n}">${n} · ${['Totalmente en desacuerdo','En desacuerdo','Ni de acuerdo ni en desacuerdo','De acuerdo','Totalmente de acuerdo'][n-1]}</option>`).join('');
    div.appendChild(select); questionHost.appendChild(div);
  });

  document.querySelector('#abForm').addEventListener('submit',e=>{
    e.preventDefault(); const record={user:document.querySelector('#abUser').value,order:document.querySelector('#abOrder').value,a_complete:document.querySelector('#aResult').value,a_seconds:Number(document.querySelector('#aTime').value),a_comment:document.querySelector('#aComment').value.trim(),b_complete:document.querySelector('#bResult').value,b_seconds:Number(document.querySelector('#bTime').value),b_comment:document.querySelector('#bComment').value.trim(),created_at:new Date().toISOString()};
    const all=read(AB_KEY); if(all.some(x=>x.user===record.user)){document.querySelector('#abFeedback').textContent='Este usuario ya tiene un registro A/B. Revisa el CSV o elimina el almacenamiento de prueba antes de repetir.';return;} all.push(record); write(AB_KEY,all); document.querySelector('#abFeedback').textContent='Registro A/B guardado en este navegador.'; e.currentTarget.reset(); renderSummary();
  });
  document.querySelector('#finalTaskForm').addEventListener('submit',e=>{
    e.preventDefault();const user=document.querySelector('#finalUser').value;const all=read(FINAL_KEY);if(all.some(x=>x.user===user)){document.querySelector('#finalTaskFeedback').textContent='Este usuario ya tiene un registro final. No se reemplazó el anterior.';return;}
    const record={user,complete:document.querySelector('#finalComplete').value,seconds:Number(document.querySelector('#finalTime').value),help:document.querySelector('#finalHelp').value,difficulty:document.querySelector('#finalDifficulty').value.trim(),created_at:new Date().toISOString()};all.push(record);write(FINAL_KEY,all);document.querySelector('#finalTaskFeedback').textContent='Tarea final guardada.';e.currentTarget.reset();renderSummary();
  });
  document.querySelector('#surveyForm').addEventListener('submit',e=>{
    e.preventDefault();const user=document.querySelector('#surveyUser').value;const all=read(SURVEY_KEY);if(all.some(x=>x.user===user)){document.querySelector('#surveyFeedback').textContent='Este usuario ya tiene una encuesta guardada. No se reemplazó la respuesta anterior.';return;}
    const answers={};questions.forEach(q=>answers[q[0]]=Number(e.currentTarget.elements[q[0]].value));
    const record={user,answers,dimensionMeans:Object.fromEntries(dimensions.map(([name,ids])=>[name,Number((ids.reduce((s,id)=>s+answers[id],0)/2).toFixed(2))])),created_at:new Date().toISOString()};all.push(record);write(SURVEY_KEY,all);document.querySelector('#surveyFeedback').textContent='Cuestionario guardado correctamente.';e.currentTarget.reset();renderSummary();
  });
  function renderSummary(){
    const surveys=read(SURVEY_KEY), abs=read(AB_KEY), finals=read(FINAL_KEY); const host=document.querySelector('#resultsSummary');
    if(!surveys.length&&!abs.length&&!finals.length){host.textContent='Aún no hay respuestas guardadas.';return;}
    let html=`<p><strong>Registros A/B:</strong> ${abs.length} de 3 · <strong>Cuestionarios:</strong> ${surveys.length} de 3 · <strong>Tareas finales:</strong> ${finals.length} de 3</p>`;
    if(surveys.length){html+='<h3>Promedios por dimensión</h3><table style="width:100%;border-collapse:collapse;font-size:.82rem"><thead><tr><th style="text-align:left">Dimensión</th><th>Promedio</th></tr></thead><tbody>';dimensions.forEach(([name])=>{const avg=surveys.reduce((s,r)=>s+r.dimensionMeans[name],0)/surveys.length;html+=`<tr><td>${name}</td><td style="text-align:center"><strong>${avg.toFixed(2)}</strong></td></tr>`;});html+='</tbody></table><p class="small-note">Promedios calculados solo con los participantes registrados hasta ahora. Completar los tres antes de interpretar.</p>';}
    if(abs.length){html+='<h3>Prueba A/B</h3>';abs.forEach(r=>{html+=`<p>${r.user} · Orden ${r.order} · A: ${r.a_complete}, ${r.a_seconds}s · B: ${r.b_complete}, ${r.b_seconds}s</p>`;});}
    if(finals.length){html+='<h3>Tarea final</h3>';finals.forEach(r=>{html+=`<p>${r.user} · Completa: ${r.complete} · ${r.seconds}s · Ayuda: ${r.help}</p>`;});}
    host.innerHTML=html;
  }
  document.querySelector('#exportSurvey').addEventListener('click',()=>{const rows=[['Usuario','Fecha',...questions.map(q=>q[0]),...dimensions.map(d=>d[0])]];read(SURVEY_KEY).forEach(r=>rows.push([r.user,r.created_at,...questions.map(q=>r.answers[q[0]]),...dimensions.map(d=>r.dimensionMeans[d[0]])]));downloadCSV('kimita_respuestas_TAM_UTAUT.csv',rows);});
  document.querySelector('#exportAB').addEventListener('click',()=>{const rows=[['Usuario','Orden','A tarea completa','A tiempo segundos','A comentario','B tarea completa','B tiempo segundos','B comentario','Fecha']];read(AB_KEY).forEach(r=>rows.push([r.user,r.order,r.a_complete,r.a_seconds,r.a_comment,r.b_complete,r.b_seconds,r.b_comment,r.created_at]));downloadCSV('kimita_prueba_AB.csv',rows);});
  document.querySelector('#exportFinal').addEventListener('click',()=>{const rows=[['Usuario','Tarea completa','Tiempo segundos','Requirió ayuda','Dificultad/comentario','Fecha']];read(FINAL_KEY).forEach(r=>rows.push([r.user,r.complete,r.seconds,r.help,r.difficulty,r.created_at]));downloadCSV('kimita_tareas_finales.csv',rows);});
  renderSummary();
})();
