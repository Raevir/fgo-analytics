from get_servant_data import FGOServantScrapper, Skill
from handle_json import save_json_file, load_json_file

def find_servant_by_id(index, servants_json):
    for servant in servants_json:
      s_id = servant.get('external_id')
      if s_id == index:
          return servant

    return None


if __name__ == "__main__":
    servants_json = load_json_file('jsons/servants.json')
    skills_json = load_json_file('jsons/skills.json')

    manager = FGOServantScrapper()
    prev_id = 0
    skill_indexes_to_update = []
    to_update = False
    for i, skill in enumerate(skills_json):
        if skill.get('servant_external_id') != prev_id:
            if to_update and manager.skills:
                print(f"[Executing] missing for {manager.servant.external_id} {manager.servant.name_en} - {manager.servant.name_jp}")
                appmedia_servant_list_soup = manager._get_appmedia_list_page_interactive()
                if not appmedia_servant_list_soup:
                    raise Exception("Failed to get appmedia list page.")

                appmedia_servant_soup = manager._get_appmedia_servant_page_interactive(appmedia_servant_list_soup)
                if not appmedia_servant_soup:
                    raise Exception("Failed to get appmedia servant_page.")

                manager._extract_servant_appmedia(appmedia_servant_soup)

                for skill_index in skill_indexes_to_update:
                    for updated_skill in manager.skills:
                        if skills_json[skill_index]['name_en'] == updated_skill.name_en:
                            print(f"Matched")
                            skills_json[skill_index]['name_jp'] = updated_skill.name_jp
                            skills_json[skill_index]['description_jp'] = updated_skill.description_jp
                            break

                    else:
                        print(f"Didnt match {skills_json[skill_index]['name_en']}")

                save_json_file('jsons/skills.json', skills_json)

            to_update = False
            skill_indexes_to_update.clear()
            manager = FGOServantScrapper()

        if not to_update and (not skill.get('name_jp') or not skill.get('description_jp')):
            print(f"[Flagging] {skill.get('name_en')} {skill.get('name_jp')}")
            to_update = True
            servant = find_servant_by_id(skill.get('servant_external_id'), servants_json)
            manager.servant.external_id = servant.get('external_id')
            manager.servant.cls = servant.get('class')
            manager.servant.name_en = servant.get('name_en')
            manager.servant.name_jp = servant.get('name_jp')

        s_id = skill.get('servant_external_id')
        name_en = skill.get('name_en')
        name_jp = skill.get('name_jp')
        desc_en = skill.get('description_en')
        desc_jp = skill.get('description_jp')
        position = skill.get('position')
        cooldown = skill.get('cooldown')
        level = skill.get('level')
        upgrade = skill.get('upgrade')
        icon_url = skill.get('icon_url')

        skill_to_append = Skill()
        skill_to_append.servant_external_id = s_id
        skill_to_append.name_en = name_en
        skill_to_append.name_jp = name_jp
        skill_to_append.description_en = desc_en
        skill_to_append.description_jp = desc_jp
        skill_to_append.position = position
        skill_to_append.cooldown = cooldown
        skill_to_append.level = level
        skill_to_append.upgrade = upgrade
        skill_to_append.icon_url = icon_url
        manager.skills.append(skill_to_append)
        skill_indexes_to_update.append(i)
        prev_id = s_id
