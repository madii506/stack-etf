// arriving from the gate: mark the page so a curtain lifts off it (runs before first paint)
try { if (sessionStorage.getItem('stack:gate')) { sessionStorage.removeItem('stack:gate'); document.documentElement.classList.add('from-gate'); } } catch (e) { }
