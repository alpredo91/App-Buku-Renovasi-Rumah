import {
  Hammer,
  Layers,
  BrickWall,
  Home,
  Grid2x2,
  DoorOpen,
  Zap,
  PaintRoller,
  HardHat,
  Coffee,
  Folder,
  Wrench,
  Truck,
  ShoppingBag,
} from 'lucide-react';

export const AVAILABLE_POS_ICONS = [
  { value: 'hammer', label: 'Palu' },
  { value: 'layers', label: 'Struktur' },
  { value: 'brick-wall', label: 'Dinding' },
  { value: 'home', label: 'Atap' },
  { value: 'grid-2x2', label: 'Lantai' },
  { value: 'door-open', label: 'Pintu' },
  { value: 'zap', label: 'Listrik' },
  { value: 'paint-roller', label: 'Cat' },
  { value: 'hard-hat', label: 'Upah' },
  { value: 'coffee', label: 'Konsumsi' },
  { value: 'wrench', label: 'Alat' },
  { value: 'truck', label: 'Material' },
  { value: 'folder', label: 'Lainnya' },
] as const;

export function PosIcon({
  name,
  className = 'w-5 h-5',
}: {
  name: string;
  className?: string;
}) {
  switch (name) {
    case 'hammer':
      return <Hammer className={className} />;
    case 'layers':
      return <Layers className={className} />;
    case 'brick-wall':
      return <BrickWall className={className} />;
    case 'home':
      return <Home className={className} />;
    case 'grid-2x2':
      return <Grid2x2 className={className} />;
    case 'door-open':
      return <DoorOpen className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'paint-roller':
      return <PaintRoller className={className} />;
    case 'hard-hat':
      return <HardHat className={className} />;
    case 'coffee':
      return <Coffee className={className} />;
    case 'wrench':
      return <Wrench className={className} />;
    case 'truck':
      return <Truck className={className} />;
    case 'shopping-bag':
      return <ShoppingBag className={className} />;
    default:
      return <Folder className={className} />;
  }
}
