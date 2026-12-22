import {fireEvent,render,screen,within,cleanup} from "@testing-library/react";
import {afterEach,expect,it} from "vitest";
import {RelativeMotionLab} from "./RelativeMotionLab";

afterEach(cleanup);
it("updates coordinates from the time slider and resets to the edited initial state",()=>{
  render(<RelativeMotionLab/>);
  const a=within(screen.getByRole("group",{name:"Object A settings"}));
  const clock=screen.getByRole("slider",{name:"Simulation time"});
  fireEvent.change(clock,{target:{value:"4"}});
  expect(a.getByText("r = (4.00, 5.00) m")).toBeInTheDocument();
  const speed=a.getByRole("spinbutton",{name:"A speed"});
  fireEvent.change(speed,{target:{value:"10"}});fireEvent.blur(speed);
  expect(a.getByText("r = (-16.00, 5.00) m")).toBeInTheDocument();
  expect(a.getByText("v = (10.00, 0.00) m/s")).toBeInTheDocument();
  fireEvent.change(clock,{target:{value:"2"}});
  expect(a.getByText("r = (4.00, 5.00) m")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:/Reset/}));
  expect(a.getByText("r = (-16.00, 5.00) m")).toBeInTheDocument();
});
