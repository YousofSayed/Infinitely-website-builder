
import directoryTree from "directory-tree";

const tree = directoryTree("./public/docs", {
  extensions: /\.(md|mdx)$/,
  attributes: ["type"],
  normalizePath: true,
});

if (!tree) {
  console.error("Could not read the documentation directory: ./public/docs");
  process.exitCode = 1;
} else {
  function simplify(node) {
    return {
      name: node.name,
      type: node.type,
      path: node.path,
      ...(node.children?.length
        ? { children: node.children.map(simplify) }
        : {}),
    };
  }

  console.log(JSON.stringify(simplify(tree), null, 2));
}