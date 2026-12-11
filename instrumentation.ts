// instrumentation.ts
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { validateStartupEnv } = await import('./src/lib/env.ts');
    validateStartupEnv();
  }
}
