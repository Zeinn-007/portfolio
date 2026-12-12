import type { ImageMetadata } from 'astro';
import mk1 from '../assets/images/mk1.png';
import mk5 from '../assets/images/mk5.png';
import argus from '../assets/images/argus.png';

export interface Stage {
  id: string;
  kicker: string;
  label: string;
  title: string;
  /** null shows the "[ RENDER OF … ]" placeholder. Add a render to src/assets/images and import it here. */
  img: ImageMetadata | null;
  alt: string;
  text: string;
  specs: { k: string; v: string }[];
}

export const stages: Stage[] = [
  {
    id: 'mk1', kicker: 'STAGE 1', label: 'MK I – II', title: 'ESP32-S3 platform', img: mk1, alt: 'Isometric CAD render of the Mark One car: printed chassis, cover, servo steering and four wheels',
    text: 'The first printed chassis and cover, with servo steering up front and an ESP32-S3 as the brain. Every component was modelled to size so the body wraps around the real parts.',
    specs: [
      { k: 'Controller', v: 'XIAO ESP32-S3' },
      { k: 'Steering', v: 'SG92R servo' },
      { k: 'Power', v: '2S 1200 mAh LiPo + buck converter' },
      { k: 'Drive', v: 'L298N, TT motors, 65 mm wheels' },
    ],
  },
  {
    id: 'mk3', kicker: 'STAGE 2', label: 'MK III – V', title: 'Arduino Uno platform', img: mk5, alt: 'Render of the Mark Five printable car body',
    text: 'Redesigned around the parts the team actually had on hand, with a sensor nose for an ultrasonic rangefinder. Mk V is shown.',
    specs: [
      { k: 'Controller', v: 'Arduino Uno R3' },
      { k: 'Drive', v: 'L293D, two DC motors' },
      { k: 'Sensing', v: 'HC-SR04 ultrasonic' },
      { k: 'Power', v: '9 V battery' },
    ],
  },
  {
    id: 'built', kicker: 'STAGE 3', label: 'AS BUILT', title: 'ARGUS kit chassis', img: argus, alt: 'Render of the as-built ARGUS four-wheel chassis',
    text: 'The final car used a 4WD acrylic kit so the team could focus on electronics and code. I modelled it as built, fully defined and fully mated, as the base for a future custom chassis.',
    specs: [
      { k: 'Plates', v: '2 × 3 mm acrylic, 305 mm long' },
      { k: 'Wheels', v: '80 mm × 28 mm' },
      { k: 'Track', v: '180 mm' },
      { k: 'Wheelbase', v: '146 mm' },
    ],
  },
];

export const defaultStage = 'mk3';
