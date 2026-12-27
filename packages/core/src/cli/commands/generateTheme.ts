import fs from 'node:fs';
import path from 'node:path';

import { runThemeGeneration } from '../themeGenerator.js';

export interface GenerateThemeCommandArgs {
  css?: string;
  out?: string;
  'include-custom'?: boolean;
  'base-css'?: string;
  watch?: boolean;
  silent?: boolean;
}

export async function handleGenerateTheme(args: GenerateThemeCommandArgs): Promise<void> {
  const customCssPath = args.css ? path.resolve(process.cwd(), args.css) : undefined;
  const outPath = args.out ? path.resolve(process.cwd(), args.out) : undefined;
  const baseCssPath = args['base-css'] ? path.resolve(process.cwd(), args['base-css']) : undefined;
  const includeCustomVars = args['include-custom'] ?? false;
  const silent = args.silent ?? false;

  const runOnce = async (): Promise<void> => {
    await runThemeGeneration({
      customCssPath,
      outPath,
      baseCssPath,
      includeCustomVars,
      silent,
    });
  };

  await runOnce();

  if (!args.watch) {
    return;
  }

  const watchedPaths = [customCssPath, baseCssPath].filter(
    (p): p is string => typeof p === 'string' && p.length > 0 && fs.existsSync(p),
  );
  if (watchedPaths.length === 0) {
    if (!silent) {
      console.warn('[cumulo] --watch specified, but no CSS file paths were provided to watch.');
    }
    return;
  }

  if (!silent) {
    console.log(`[cumulo] Watching ${watchedPaths.join(', ')} for theme changes...`);
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  let inFlight = false;
  let rerunQueued = false;
  const watchers: fs.FSWatcher[] = [];

  const executeRegen = (): void => {
    if (inFlight) {
      rerunQueued = true;
      return;
    }
    inFlight = true;
    runOnce()
      .catch((err: unknown) => {
        console.error(
          `[cumulo] Theme regeneration failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      })
      .finally(() => {
        inFlight = false;
        if (rerunQueued) {
          rerunQueued = false;
          executeRegen();
        }
      });
  };

  const scheduleRegen = (): void => {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
    timer = setTimeout(() => {
      timer = undefined;
      executeRegen();
    }, 80);
  };

  try {
    for (const filePath of watchedPaths) {
      const watcher = fs.watch(filePath, scheduleRegen);
      watcher.on('error', (err: unknown) => {
        console.error(
          `[cumulo] Theme watcher error on ${filePath}: ${err instanceof Error ? err.message : String(err)}`,
        );
      });
      watchers.push(watcher);
    }
  } catch (err: unknown) {
    for (const watcher of watchers) {
      watcher.close();
    }
    throw err;
  }

  await new Promise<void>((resolve) => {
    const cleanup = (): void => {
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
      for (const watcher of watchers) {
        watcher.close();
      }
      process.off('SIGINT', cleanup);
      process.off('SIGTERM', cleanup);
      resolve();
    };
    process.on('SIGINT', cleanup);
    process.on('SIGTERM', cleanup);
  });
}
