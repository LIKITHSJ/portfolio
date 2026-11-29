export const profile = {
  name: 'Likhith S J',
  role: 'B.Tech CSE @ Dayananda Sagar University (2022–2026)',
  focus: 'network security · IoT security · adversarial ML',
  // next: 'MSc Computer Science — Germany, 2027', // add back after admission
  location: 'Bengaluru, India',
}

export type Project = {
  slug: string
  name: string
  tag: string
  detail: string
  url: string
  year: string
  tech: string[]
  image?: string // e.g. '/projects/iot-fort.png' (put files in public/projects/)
}

export const projects: Project[] = [
  {
    slug: 'revive-link',
    name: 'Revive-Link',
    tag: 'Disaster-response LoRa mesh network',
    detail: 'AES-128-GCM encryption, AODV routing. Patent application filed. Project lead.',
    url: 'https://github.com/LIKITHSJ/Revive-Link',
    year: '2025–26',
    tech: ['LoRa', 'ESP32', 'AES-GCM', 'AODV'],
  },
  {
    slug: 'iot-fort',
    name: 'IoT Fort',
    tag: 'Zero Trust access control for IoT devices',
    detail: 'Published at IEEE ICISC 2025.',
    url: 'https://github.com/LIKITHSJ/IoT-Fort',
    year: '2025',
    tech: ['ESP32', 'MQTT', 'Zero Trust'],
  },
  {
    slug: 'evasight',
    name: 'Evasight',
    tag: 'Adversarially robust, explainable intrusion detection',
    detail: 'Constraint-respecting attack engine; XGBoost with SHAP/LIME. In progress.',
    url: 'https://github.com/LIKITHSJ/evasight',
    year: '2026',
    tech: ['Python', 'XGBoost', 'SHAP'],
  },
]

export const links = [
  { name: 'github', url: 'https://github.com/LIKITHSJ' },
  { name: 'linkedin', url: 'https://www.linkedin.com/in/likhith-s-j' },
]