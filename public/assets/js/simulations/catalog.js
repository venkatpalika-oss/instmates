export const CATEGORIES = Object.freeze([
  { name:'Process measurement', topics:['Pressure','Flow','Level','Temperature'] },
  { name:'Signals & control', topics:['4–20 mA','Transmitter scaling','Control loops','PID fundamentals'] },
  { name:'Process analyzers', topics:['Oxygen analyzer','Gas analyzer','Gas chromatograph','Moisture analyzer','Sample conditioning'] },
  { name:'Calibration & troubleshooting', topics:['Calibration exercises','Fault diagnosis','Loop troubleshooting','Analyzer troubleshooting'] }
]);
export const SIMULATIONS = Object.freeze([
  { lab:'01', topics:['4–20 mA','Transmitter scaling'], id:'4-20ma-loop', category:'Signals & control', title:'4–20 mA transmitter & loop',
    href:'/simulations/4-20ma-loop/', description:'Follow a signal from process to display. Change ranges, inject faults and trace the evidence.',
    tags:['4–20 mA','Transmitter scaling','Fault diagnosis'] },
  { lab:'02', id:'pressure-transmitter-calibration', category:'Calibration & troubleshooting', topics:['Pressure','Calibration exercises'], title:'Pressure Transmitter Calibration', href:'/simulations/pressure-transmitter-calibration/', description:'Apply pressure, record nine observations, diagnose errors and compare as-found with as-left.', tags:['Pressure','Calibration'] },
  { lab:'DESALTER', id:'desalter', category:'Process measurement', topics:['Level','Control loops','Fault diagnosis'], title:'Desalter Training Simulator', href:'/labs/desalter/', description:'Explore interface-level control, protection-channel voting and guided fault investigation. Public educational demo—not for plant operation.', tags:['Level','Control loops','Fault diagnosis'] },
  { lab:'O₂', id:'oxymitter-4000', category:'Process analyzers', topics:['Oxygen analyzer','Calibration exercises','Analyzer troubleshooting'], title:'Oxymitter 4000 Oxygen Analyzer', href:'/labs/oxymitter-4000/', description:'Explore oxygen signals, calibration states and documented faults in a manufacturer-manual-based educational simulator. No equipment connection.', tags:['Oxygen analyzer','Calibration','Diagnostics'] },
  { lab:'3D', id:'shelterlab', category:'Process analyzers', topics:['Analyzer troubleshooting','Fault diagnosis','Level'], title:'ShelterLab 3D — Analyzer Shelter', href:'/labs/shelterlab/', description:'Explore an analyzer shelter, introduce faults and trace signals through a virtual PLC. Compare commands with equipment feedback.', tags:['PLC','HVAC','Fault diagnosis'] }
]);
