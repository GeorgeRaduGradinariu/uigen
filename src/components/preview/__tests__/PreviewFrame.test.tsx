import { test, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, waitFor } from "@testing-library/react";
import { PreviewFrame } from "@/components/preview/PreviewFrame";
import { useFileSystem } from "@/lib/contexts/file-system-context";
import {
  createImportMap,
  createPreviewHTML,
} from "@/lib/transform/jsx-transformer";

vi.mock("@/lib/contexts/file-system-context");
vi.mock("@/lib/transform/jsx-transformer");

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function mockFileSystemContext(files: Map<string, string>, refreshTrigger = 0) {
  const mockUseFileSystem = useFileSystem as ReturnType<typeof vi.fn>;
  mockUseFileSystem.mockReturnValue({
    getAllFiles: () => files,
    refreshTrigger,
  });
}

test("shows the welcome screen on first load when there are no files", () => {
  mockFileSystemContext(new Map());

  render(<PreviewFrame />);

  expect(screen.getByText("Welcome to UI Generator")).toBeDefined();
});

test("shows an error when files exist but no entry point can be found", () => {
  mockFileSystemContext(new Map([["/readme.txt", "hello"]]));

  render(<PreviewFrame />);

  expect(
    screen.getByText(
      "No React component found. Create an App.jsx or index.jsx file to get started."
    )
  ).toBeDefined();
});

test("renders an iframe with the generated preview HTML when App.jsx exists", async () => {
  mockFileSystemContext(new Map([["/App.jsx", "export default function App() {}"]]));

  const mockCreateImportMap = createImportMap as ReturnType<typeof vi.fn>;
  const mockCreatePreviewHTML = createPreviewHTML as ReturnType<typeof vi.fn>;
  mockCreateImportMap.mockReturnValue({
    importMap: '{"imports":{}}',
    styles: "",
    errors: [],
  });
  mockCreatePreviewHTML.mockReturnValue("<html>preview</html>");

  const { container } = render(<PreviewFrame />);

  await waitFor(() => {
    const iframe = container.querySelector("iframe");
    expect(iframe?.srcdoc).toBe("<html>preview</html>");
  });

  expect(mockCreatePreviewHTML).toHaveBeenCalledWith(
    "/App.jsx",
    '{"imports":{}}',
    "",
    []
  );
});

test("falls back to another entry point such as index.jsx when App.jsx is absent", async () => {
  mockFileSystemContext(new Map([["/index.jsx", "export default function App() {}"]]));

  const mockCreateImportMap = createImportMap as ReturnType<typeof vi.fn>;
  const mockCreatePreviewHTML = createPreviewHTML as ReturnType<typeof vi.fn>;
  mockCreateImportMap.mockReturnValue({
    importMap: "{}",
    styles: "",
    errors: [],
  });
  mockCreatePreviewHTML.mockReturnValue("<html>index preview</html>");

  render(<PreviewFrame />);

  await waitFor(() => {
    expect(mockCreatePreviewHTML).toHaveBeenCalledWith(
      "/index.jsx",
      "{}",
      "",
      []
    );
  });
});

test("shows an error message when generating the preview throws", async () => {
  mockFileSystemContext(new Map([["/App.jsx", "export default function App() {}"]]));

  const mockCreateImportMap = createImportMap as ReturnType<typeof vi.fn>;
  mockCreateImportMap.mockImplementation(() => {
    throw new Error("Transform failed");
  });

  render(<PreviewFrame />);

  await waitFor(() => {
    expect(screen.getByText("Transform failed")).toBeDefined();
  });
  expect(screen.getByText("No Preview Available")).toBeDefined();
});
