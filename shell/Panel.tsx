import { profile } from "../content";
import { HomeOnly } from "./HomeOnly";
import { Menu } from "./Menu";
import { Opener } from "./Opener";
import { PanelFrame } from "./PanelFrame";
import { ProjectSlider } from "./ProjectSlider";

/** The side panel shared by every page: the name, the opener, the menu and, on the home page, the project slider. */
export function Panel() {
  return (
    <PanelFrame
      name={profile.name}
      intro={<Opener />}
      menu={<Menu />}
      slider={
        <HomeOnly>
          <ProjectSlider />
        </HomeOnly>
      }
    />
  );
}
