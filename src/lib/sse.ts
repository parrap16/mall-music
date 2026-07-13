import { EventEmitter } from 'events';

class QueueEventEmitter extends EventEmitter {
  private static instance: QueueEventEmitter;

  private constructor() {
    super();
    this.setMaxListeners(200); // Allow many screens and users to connect simultaneously
  }

  public static getInstance(): QueueEventEmitter {
    if (!QueueEventEmitter.instance) {
      QueueEventEmitter.instance = new QueueEventEmitter();
    }
    return QueueEventEmitter.instance;
  }
}

export const queueEvents = QueueEventEmitter.getInstance();
