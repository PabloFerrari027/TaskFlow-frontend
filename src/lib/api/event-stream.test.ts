import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseSseChunk } from "./event-stream.ts";

describe("parseSseChunk", () => {
  it("separa frames completos e guarda o pedaço incompleto", () => {
    assert.deepEqual(parseSseChunk('data: {"a":1}\n\ndata: {"b"'), {
      data: ['{"a":1}'],
      rest: 'data: {"b"',
    });
  });

  it("ignora :ping e linhas de comentário", () => {
    assert.deepEqual(parseSseChunk(':ping\n\ndata: {"x":2}\n\n'), {
      data: ['{"x":2}'],
      rest: "",
    });
  });

  it("aceita CRLF", () => {
    assert.deepEqual(parseSseChunk('data: {"x":3}\r\n\r\n'), {
      data: ['{"x":3}'],
      rest: "",
    });
  });

  it("junta várias linhas data do mesmo frame com \\n", () => {
    assert.deepEqual(parseSseChunk("data: a\ndata: b\n\n"), {
      data: ["a\nb"],
      rest: "",
    });
  });
});
