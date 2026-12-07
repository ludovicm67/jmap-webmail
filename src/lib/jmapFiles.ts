import {
  JMAP_CORE,
  JMAP_FILENODE,
  JMAPResponse,
  parseSetResponse,
  postJmap,
  uploadBlob,
} from './jmap';

/**
 * A JMAP FileNode (draft-ietf-jmap-filenode-20). `@type` is "Directory",
 * "File" or "SymLink"; unknown types may appear and are shown as plain entries.
 */
export type FileNode = {
  id: string;
  '@type': 'Directory' | 'File' | 'SymLink' | (string & {});
  parentId?: string | null;
  blobId?: string | null;
  size?: number | null;
  name: string;
  mediaType?: string | null;
  modified?: string;
};

const auth = (header: string) => ({ Authorization: header });

/** All file-storage nodes; the UI builds the folder tree client-side. */
export const fetchNodes = async (
  apiUrl: string,
  accountId: string,
  header: string,
): Promise<JMAPResponse<FileNode[]>> => {
  const json = await postJmap(
    apiUrl,
    {
      using: [JMAP_CORE, JMAP_FILENODE],
      methodCalls: [
        [
          'FileNode/get',
          {
            accountId,
            ids: null,
            properties: [
              '@type',
              'parentId',
              'blobId',
              'size',
              'name',
              'mediaType',
              'modified',
            ],
          },
          '0',
        ],
      ],
    },
    auth(header),
  );
  const m = (json?.methodResponses as unknown[] | undefined)?.[0] as
    [string, { list?: FileNode[] }] | undefined;
  if (!m || m[0] !== 'FileNode/get' || !Array.isArray(m[1]?.list)) {
    return { success: false, message: 'could not fetch files' };
  }
  return { success: true, data: m[1].list };
};

export const createFolder = async (
  apiUrl: string,
  accountId: string,
  name: string,
  parentId: string | null,
  header: string,
): Promise<JMAPResponse<true>> => {
  const json = await postJmap(
    apiUrl,
    {
      using: [JMAP_CORE, JMAP_FILENODE],
      methodCalls: [
        [
          'FileNode/set',
          {
            accountId,
            create: { f: { '@type': 'Directory', name, parentId } },
          },
          '0',
        ],
      ],
    },
    auth(header),
  );
  return parseSetResponse(json, 'FileNode/set', 'created', 'f');
};

export const uploadFile = async (
  apiUrl: string,
  accountId: string,
  uploadUrl: string,
  file: File,
  parentId: string | null,
  header: string,
): Promise<JMAPResponse<true>> => {
  const up = await uploadBlob(
    uploadUrl,
    accountId,
    file,
    file.type || 'application/octet-stream',
    auth(header),
  );
  if (!up.success) return up;
  const json = await postJmap(
    apiUrl,
    {
      using: [JMAP_CORE, JMAP_FILENODE],
      methodCalls: [
        [
          'FileNode/set',
          {
            accountId,
            create: {
              f: {
                '@type': 'File',
                name: file.name,
                parentId,
                blobId: up.data.blobId,
                mediaType: up.data.type,
                size: up.data.size || file.size,
              },
            },
          },
          '0',
        ],
      ],
    },
    auth(header),
  );
  return parseSetResponse(json, 'FileNode/set', 'created', 'f');
};

export const destroyNode = async (
  apiUrl: string,
  accountId: string,
  id: string,
  header: string,
): Promise<JMAPResponse<true>> => {
  const json = await postJmap(
    apiUrl,
    {
      using: [JMAP_CORE, JMAP_FILENODE],
      methodCalls: [['FileNode/set', { accountId, destroy: [id] }, '0']],
    },
    auth(header),
  );
  return parseSetResponse(json, 'FileNode/set', 'destroyed', id);
};
