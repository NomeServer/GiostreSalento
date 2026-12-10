/* ===== SHADER PRONTI PRIMA DI SERVIRE =====
   Three.js prepara (compila) il programma di un materiale solo la prima volta che lo disegna: se un pezzo nascosto
   compare dopo (un camion che parte, la giostra dell'altro, un pezzo del montaggio) il gioco si ferma mentre compila.
   Qui si compila tutto subito, anche quello che adesso e' nascosto, con le luci accese come stanno ora
   (le luci dentro i gruppi nascosti restano spente, cosi' il numero di luci non cambia). Vale per tutte le giostre. */
export function prewarm(renderer, scene, camera) {
  const shown = [],
    lightsOff = [];
  const effVis = (o) => {
    for (let p = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  };
  scene.traverse((o) => {
    if (o.isLight && o.visible && !effVis(o)) lightsOff.push(o);
  });
  for (const l of lightsOff) l.visible = false;
  scene.traverse((o) => {
    if (!o.isLight && !o.visible) {
      o.visible = true;
      shown.push(o);
    }
  });
  let p = null;
  try {
    // stesso tetto di luci del disegno vero (le piu' vicine accese, le altre di riserva): stessi programmi
    if (renderer.padNow) renderer.padNow();
    if (renderer.lightBudget) renderer.lightBudget(camera);
    if (renderer.padNow) renderer.padNow();
    // (la parte che sceglie i materiali e' subito: dopo si rimette tutto com'era, la compilazione continua da sola)
    p = renderer.compileAsync(scene, camera);
  } catch (e) {
    p = null;
  } finally {
    if (renderer.lightUnbudget) renderer.lightUnbudget();
    for (const o of shown) o.visible = false;
    for (const l of lightsOff) l.visible = true;
  }
  // al massimo 8 secondi: se la scheda video si blocca a meta' la promessa non finirebbe mai (schermo nero per sempre)
  return p ? Promise.race([p.catch(() => {}), new Promise((r) => setTimeout(r, 8000))]) : Promise.resolve();
}
