export type Idea = {
  problem: string
  idea: string
  how: string[]
  result: string
}

export const ideas: Record<string, Idea> = {
  'revive-link': {
    problem: 'When cellular networks fail in a disaster, people cannot call for help.',
    idea: 'Turn every handheld into part of the network: an offline, self-healing mesh that carries SOS alerts hop by hop.',
    how: [
      'One-button SOS with live GPS location over 433 MHz LoRa',
      'AODV-style route discovery, up to 5 hops, with ACK and retry',
      'Routes heal around failed relays; AES-128-GCM protects every alert',
    ],
    result: 'Basis of an Indian patent application (No. 202641020566). I led the project.',
  },
  'iot-fort': {
    problem: 'Smart-home devices usually trust anything on the local network.',
    idea: 'IoT Fort acts as a Zero Trust gateway: every request from any peripheral device is verified before anything happens.',
    how: [
      'Peripheral devices (sensors, cameras, …) send requests over MQTT',
      'The gateway checks device identity and the allowed time window',
      'It decides ALLOW or DENY and controls the appliance',
    ],
    result: 'Responds in 250–400 ms on low-cost ESP32 hardware. Published at IEEE ICISC 2025.',
  },
  evasight: {
    problem: 'ML intrusion detectors can be attacked with small, realistic changes to network traffic.',
    idea: 'Attack the detector the way a real attacker would, then check whether its explanations stay stable.',
    how: [
      'Pad and delay packets, then recompute flow features (realistic attacks)',
      'Calibrated XGBoost detectors on three public datasets',
      'Measure how SHAP and LIME explanations shift under attack',
    ],
    result: 'AUC 0.966–1.000 on three datasets; evasion stays low (≤ 5.46% at ε = 1.0). Explanation study in progress.',
  },
}