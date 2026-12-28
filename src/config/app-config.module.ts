import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { setPublicLocale } from '../i18n';
import { validate } from './validate';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (env) => {
        const config = validate(env);
        setPublicLocale(config.BOT_LOCALE);
        return config;
      },
    }),
  ],
  exports: [ConfigModule],
})
export class AppConfigModule {}
