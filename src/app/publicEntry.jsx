import React from "react";
import { BrowserRouter } from "react-router-dom";
import PublicSite from "./PublicSite";
import { mount } from "./prerendered";

mount(<BrowserRouter><PublicSite /></BrowserRouter>);
