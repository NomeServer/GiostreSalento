// Pacchetto SOLO PER LE MISURE (non entra nel gioco): espone buildCompanionKit e la geometria della riunione nella pagina,
// col motore preso da window.GS.mod come i pacchetti delle giostre. Lo compila e lo inietta tools/piazza/quattro_piazzale.mjs.
import { buildCompanionKit } from "../../src/piazza/companion_kit.js";
import { layout } from "../../src/piazza/riunione.js";
import { RIDES } from "../../src/engine/rides.js";
window.__kitProva = { buildCompanionKit, layout, RIDES };
