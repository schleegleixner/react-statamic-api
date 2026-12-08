/**
 * @param req Pass the request so a protected dashboard checks the login
 *            before serving the file. Without it the download stays open.
 */
export default function responseDownload(file_name: string, req?: Request): Promise<Response>;
