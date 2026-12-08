+++
title = "ReSharper 4.5 Beta Released - First Impressions"
date = 2009-03-18T06:46:28Z
aliases = ["/2009/03/resharper-4-5-beta-released/"]
+++
_[**Update:** this article is now obsolete, and the links below might not work. Please download the latest ReSharper version from the JetBrains website.]_

JetBrains just <a href="https://web.archive.org/web/20080829115531/http://www.jetbrains.com/resharper/beta.html" target="_blank">announced</a> that ReSharper 4.5 has reached Beta status, and now available to <a href="http://download.jetbrains.com/resharper/ReSharperSetup.4.5.1208.6.msi" target="_blank">download</a>.

<!-- more -->

Here are some of my first impressions:

The installation was a snap - it asked to remove the previous version (4.1), and installed the new version instead, while keeping the previous settings.
  * There is a noticeable improvement in the Visual Studio 2008 responsiveness after startup, Start Page appears to be frozen much less than before.
  * Memory usage has dramatically improved! **devenv.exe** is no longer the hungriest process on my system, Firefox has regained its rightful place at the top of the Task Manager:

  {{ image(path="image10.png") }}

  * The **Options** dialog contains a new page for **Naming Style** settings, allowing much more control in customizing the naming conventions:

  {{ image(path="image11.png") }}

  * Finally, there is now a solution-wide analysis of unused public/protected methods, as well as visibility (works only when solution-wide analysis is on):

  {{ image(path="image12.png") }}

  {{ image(path="image13.png") }}

That's it for now. The beta seems stable and fast! Another quality product from the wizards at JetBrains. Can't wait for the final version!