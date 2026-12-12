export class ErrorAplicacion extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

