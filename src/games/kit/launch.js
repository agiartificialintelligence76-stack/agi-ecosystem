// Only one edition is mounted, so Classic simulations keep their own input,
// sound, scores and saved campaigns. Never load the two sets of styles together.
export async function launch(id, rework, classic) {
  const original = new URLSearchParams(location.search).has('classic');
  try {
    if (original) return await classic();
    let root = document.getElementById('ak-root');
    if (!root) {
      // Three legacy pages ship a complete, game-specific interface.
      for (const child of [...document.body.children]) {
        if (child.id !== 'agi-intro' && child.tagName !== 'SCRIPT') child.remove();
      }
      root = document.createElement('main');
      root.id = 'ak-root';
      document.body.append(root);
    }
    const [{ mount }, game] = await Promise.all([import('./cabinet.js'), rework()]);
    mount(root, id, game);
  } catch (error) {
    console.error(error);
    const reload = document.createElement('a');
    reload.href = location.href;
    reload.textContent = 'This game could not load. Tap to retry.';
    document.body.replaceChildren(reload);
  }
}
