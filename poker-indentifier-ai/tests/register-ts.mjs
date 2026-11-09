import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, nextResolve) {
    const name = specifier.split('/').pop() ?? '';
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && !name.includes('.')) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});
