import { themes } from '../lib/themes'
export type VFile = { name: string; lang: 'vim' | 'md' | 'sh'; content: string }

export const files: VFile[] = [
    {
    name: 'likhithrc',
    lang: 'vim',
    content: `" ~/.likhithrc — click here · i to edit · Esc to stop · : for commands
" files: :ls · open: :e skills.md · tabs: gt / gT · scroll: j / k

set name="Likhith S J"
set role="CS engineer · security"
set focus=network,iot,adversarial-ml
set langs=python,typescript,c
set editor=vim

" themes:  :colorscheme ${Object.keys(themes).join(' | ')}
" fun:     :matrix · :hack · :sl`,
  },
  {
    name: 'skills.md',
    lang: 'md',
    content: `# skills

## security & networking
- Zero Trust architecture, AES-GCM encryption
- MQTT, LoRa, AODV routing, Linux
- adversarial ML for intrusion detection

## programming
- Python, C/C++, Java, Bash
- TypeScript, React, Node.js / Express

## embedded & iot
- ESP32, Arduino IDE, GPS modules

## machine learning
- scikit-learn, pandas, XGBoost, SHAP / LIME

## tools
- Git / GitHub, AWS, Vercel, Render, MySQL, MongoDB`,
  },
  {
    name: 'publications.md',
    lang: 'md',
    content: `# publications & patents

## IEEE · ICISC 2025
**IoT Fort: A Real-Time Zero Trust Security System for Residential Automation**
Sowmya H D, Likhith S J, Keerthana N M
9th Int. Conference on Inventive Systems and Control, Coimbatore, 2025
[doi.org/10.1109/ICISC65841.2025.11188994](https://doi.org/10.1109/ICISC65841.2025.11188994)

## patent application · India
**Revive-Link: Offline mesh communication system for disaster management and women safety**
Application No. 202641020566 · filed 22 Feb 2026 · published 6 Mar 2026
project lead · status: awaiting request for examination

## in progress
**Evasight** — adversarially robust, explainable intrusion detection
[github.com/LIKITHSJ/evasight](https://github.com/LIKITHSJ/evasight)`,
  },
  {
    name: 'contact.sh',
    lang: 'sh',
    content: `#!/usr/bin/env bash
# reach me — pick one

echo "email    → likhi.javarappa@gmail.com"
echo "github   → https://github.com/LIKITHSJ"
echo "linkedin → https://www.linkedin.com/in/likhith-s-j"
echo "site     → https://likhith-sj.vercel.app"

# location: Bengaluru, India`,
  },
]