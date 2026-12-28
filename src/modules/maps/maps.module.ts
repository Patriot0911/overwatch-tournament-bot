import { Module } from '@nestjs/common';
import { MapRandomizerService } from './map-randomizer.service';
import { MapsCommand } from './maps.command';

@Module({
  providers: [MapRandomizerService, MapsCommand],
  exports: [MapRandomizerService],
})
export class MapsModule {}
