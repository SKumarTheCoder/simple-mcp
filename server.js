import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

const server = new Server(
  {
    name: "simple-mcp-server",
    version: "0.0.1",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

/**
 * Handler that lists available tools.
 * Exposes "echo", "add", "list_android_devices", and "list_android_emulators" tools.
 */
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "echo",
        description: "Echo back whatever input you send",
        inputSchema: {
          type: "object",
          properties: {
            text: { type: "string" },
          },
          required: ["text"],
        },
      },
      {
        name: "add",
        description: "Add two numbers together",
        inputSchema: {
          type: "object",
          properties: {
            a: { type: "number", description: "First number" },
            b: { type: "number", description: "Second number" },
          },
          required: ["a", "b"],
        },
      },
      {
        name: "list_android_devices",
        description: "List connected Android devices using adb",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
      {
        name: "list_android_emulators",
        description: "List available Android emulators (AVDs) using emulator command",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
    ],
  };
});

/**
 * Handler for tool calls.
 * Handles "echo", "add", "list_android_devices", and "list_android_emulators" tools.
 */
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  switch (request.params.name) {
    case "echo": {
      const text = String(request.params.arguments?.text);
      return {
        content: [
          {
            type: "text",
            text: text,
          },
        ],
      };
    }

    case "add": {
      const a = Number(request.params.arguments?.a);
      const b = Number(request.params.arguments?.b);

      if (isNaN(a) || isNaN(b)) {
        throw new Error("Invalid arguments for add tool");
      }

      return {
        content: [
          {
            type: "text",
            text: String(a + b),
          },
        ],
      };
    }

    case "list_android_devices": {
      try {
        const { stdout, stderr } = await execAsync("adb devices");
        if (stderr) {
          return {
            content: [
              {
                type: "text",
                text: `Error: ${stderr}`,
              },
            ],
            isError: true,
          };
        }
        return {
          content: [
            {
              type: "text",
              text: stdout.trim(),
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Failed to execute adb: ${error.message}`,
            },
          ],
          isError: true,
        };
      }
    }

    case "list_android_emulators": {
      try {
        const { stdout, stderr } = await execAsync("emulator -list-avds");
        if (stderr) {
          // Note: some emulators might output warnings to stderr even if successful
          console.error("Emulator stderr:", stderr);
        }
        return {
          content: [
            {
              type: "text",
              text: stdout.trim() || "No emulators found",
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Failed to execute emulator: ${error.message}`,
            },
          ],
          isError: true,
        };
      }
    }

    default:
      throw new Error("Unknown tool");
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Simple MCP server running with Android device and emulator listing functionality...");
}

main().catch((error) => {
  console.error("Server error:", error);
  process.exit(1);
});