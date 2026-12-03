export const service='https://loopcut-share-service.vrajpatell.chatgpt.site';
export const validId=(id:string)=>/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id);
