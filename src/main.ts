import { ConfigService } from '@nestjs/config';
import { createApplication } from './create-application';

async function bootstrap(): Promise<void> {
  const app = await createApplication();
  await app.listen(
    app.get(ConfigService).getOrThrow<number>('PORT'),
    '0.0.0.0',
  );
}

void bootstrap().catch(() => {
  // Driver/configuration exceptions may contain credentials; never print their contents.
  console.error(
    'Service startup failed. Check local configuration and dependency availability.',
  );
  process.exitCode = 1;
});
