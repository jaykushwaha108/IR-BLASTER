import React from 'react';
import {
  Fan,
  Lightbulb,
  Projector,
  SlidersHorizontal,
  Snowflake,
  Speaker,
  Tv,
  TvMinimalPlay,
  Wind,
} from 'lucide-react';
import { ApplianceType } from '../types';

interface ApplianceIconProps {
  type: ApplianceType;
  className?: string;
}

export const ApplianceIcon: React.FC<ApplianceIconProps> = ({ type, className = 'w-5 h-5' }) => {
  switch (type) {
    case 'tv':
      return <Tv className={className} />;
    case 'stb':
      return <TvMinimalPlay className={className} />;
    case 'ac':
      return <Snowflake className={className} />;
    case 'fan':
      return <Fan className={className} />;
    case 'cooler':
      return <Wind className={className} />;
    case 'light':
      return <Lightbulb className={className} />;
    case 'projector':
      return <Projector className={className} />;
    case 'soundbar':
      return <Speaker className={className} />;
    case 'custom':
    default:
      return <SlidersHorizontal className={className} />;
  }
};
