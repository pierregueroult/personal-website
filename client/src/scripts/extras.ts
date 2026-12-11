// The legend and the red pen are opened by few visitors, so their styles stay out of the CSS
// inlined in every page: this fetches them, once, the first time either opens.
import href from "../styles/extras.css?url";

let loading: Promise<void> | undefined;

export function loadExtras(): Promise<void> {
  loading ??= new Promise((resolve) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    // an error still resolves: the dialog opens unstyled rather than not at all
    link.addEventListener("load", () => resolve());
    link.addEventListener("error", () => resolve());
    document.head.append(link);
  });
  return loading;
}
