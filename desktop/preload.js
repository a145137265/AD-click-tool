const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Test operations
  startTest: (config) => ipcRenderer.invoke('start-test', config),
  testSingle: (data) => ipcRenderer.invoke('test-single', data),
  stopTest: () => ipcRenderer.invoke('stop-test'),
  getStatus: () => ipcRenderer.invoke('get-status'),
  
  // Report operations
  openReport: (path) => ipcRenderer.invoke('open-report', path),
  listReports: () => ipcRenderer.invoke('list-reports'),
  
  // Dialog operations
  selectFolder: () => ipcRenderer.invoke('select-folder'),
  
  // Event listeners
  onLog: (callback) => {
    ipcRenderer.on('log', (event, data) => callback(data));
  },
  
  removeLogListener: () => {
    ipcRenderer.removeAllListeners('log');
  }
});
