import requests
import os
from bs4 import BeautifulSoup
from urllib.parse import urlparse
import hashlib
from pathlib import Path


BASE_DIR = os.path.dirname(os.path.abspath(__file__))


def download_html(url, filename=None, folder='htmls', force_download=False):
    """
    Download HTML from a URL and save to file
    """
    
    if not filename:
        filename = generate_file_name(url)

    file_path = os.path.join(folder, filename)
    if os.path.exists(file_path) and not force_download:
        print(f"File already exists: {file_path}. Skipping download and loading from disk.")
        return load_html(file_path)

    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
    }
    
    try:
        print(f"Downloading file {url}")
        response = requests.get(url, headers=headers)
        response.raise_for_status()  # Raise exception for bad status codes
        
        # Save HTML to file
        
        with open(file_path, 'w', encoding='utf-8') as f:
            f.write(response.text)
        
        print(f"HTML saved to: {file_path}")
        return load_html(file_path)
        
    except requests.RequestException as e:
        print(f"Error downloading {url}: {e}")
        return None

def load_html(filename):
    """
    Load HTML from local file and parse with BeautifulSoup
    """

    try:
        with open(filename, 'r', encoding='utf-8') as f:
            html_content = f.read()
        return BeautifulSoup(html_content, 'html.parser')
    except FileNotFoundError:
        print(f"File {filename} not found")
        return None

def generate_file_name(url):
    parsed_url = urlparse(url)
    domain = parsed_url.netloc.replace('www.', '')
    path = parsed_url.path.replace('/', '_') if parsed_url.path else 'homepage'
    filename = f"{domain}_{path}.html".replace('//', '_')
    
    return filename

def download_image(image_url, dest_folder):
    """
    Download an image from URL and save it locally with duplicate checking.
    
    Args:
        image_url (str): URL of the image to download
        dest_folder (str): Destination folder path (e.g., 'public/icons/skill/')
    
    Returns:
        str: Local media URL or original URL if download failed
    """
    
    try:
        # Check if can use the API
        if 'fandom.com/wiki/' in image_url and '?file=' in image_url:
            image_url = get_fandom_image_url(image_url)

        # Extract filename from URL
        parsed_url = urlparse(image_url)
        original_filename = os.path.basename(parsed_url.path)
        
        if not original_filename:
            # Fallback if no filename in URL
            url_hash = hashlib.md5(image_url.encode()).hexdigest()[:12]
            original_filename = f"{url_hash}.webp"
        
        # Create full paths
        full_dest_folder = os.path.join(BASE_DIR, dest_folder)
        full_media_folder = os.path.join(BASE_DIR, dest_folder.replace('public', 'media'))
        
        # Ensure destination folder exists
        os.makedirs(full_dest_folder, exist_ok=True)
        
        local_path = os.path.join(full_dest_folder, original_filename)
        media_path = os.path.join(full_media_folder, original_filename)
        

        # Check if image already exists
        if os.path.exists(local_path):
            print(f"Image already exists: {media_path}")
            return '/' + media_path.replace('\\', '/').replace(BASE_DIR.replace('\\', '/') + '/', '').replace('../', '')
        
        
        print("Downloading image:")
        print(image_url)
        print('\n')

        # Download the image
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
        
        response = requests.get(image_url, headers=headers, timeout=30)
        response.raise_for_status()
        
        # Save the image
        with open(local_path, 'wb') as f:
            f.write(response.content)
        
        print(f"Image downloaded successfully: {media_path}")
        # Return relative media path
        relative_media_path = '/' + media_path.replace('\\', '/').replace(BASE_DIR.replace('\\', '/') + '/', '').replace('../', '')
        return relative_media_path
        
    except requests.exceptions.RequestException as e:
        print(f"Error downloading image {image_url}: {e}")
        return image_url  # Return original URL if download fails
    except IOError as e:
        print(f"Error saving image {image_url}: {e}")
        return image_url  # Return original URL if save fails
    except Exception as e:
        print(f"Unexpected error with image {image_url}: {e}")
        return image_url  # Return original URL for any other error

def get_html_files_pathlib(folder_path):
    """Get all .html files using pathlib (recursive)"""
    folder = Path(folder_path)
    html_files = [str(file_path) for file_path in folder.rglob("*.html")]
    return html_files

def get_html_files_pathlib_objects(folder_path):
    """Get .html files as Path objects"""
    folder = Path(folder_path)
    html_files = list(folder.rglob("*.html"))
    return html_files

def update_servant_images(servant_data):
    """
    Update servant data with local image URLs
    """

    try:
        # Download and update icon
        if servant_data.get('icon_url'):
            servant_data['icon_url'] = download_image(
                servant_data['icon_url'],
                'public/icons/servant/'
            )
        
        # Download and update portrait
        if servant_data.get('portrait_url'):
            servant_data['portrait_url'] = download_image(
                servant_data['portrait_url'],
                'public/portraits/servant/'
            )
        
        return servant_data
    except Exception as e:
        print(f"Error updating servant images: {e}")
        return servant_data

def update_skill_images(skills):
    """
    Update skill data with local image URLs
    """

    try:
        for skill in skills:
            if skill.get('img'):
                skill['img'] = download_image(
                    skill['img'],
                    'public/icons/skill/'
                )
        return skills
    except Exception as e:
        print(f"Error updating skill images: {e}")
        return skills

def get_fandom_image_url(redirect_url):
    """
    Get direct image URL using Fandom API
    """

    try:
        # Extract filename from URL
        from urllib.parse import parse_qs, urlparse
        parsed = urlparse(redirect_url)
        query_params = parse_qs(parsed.query)
        
        if 'file' in query_params:
            filename = query_params['file'][0]
            # Use Fandom API to get file details
            api_url = f"https://fategrandorder.fandom.com/api.php"
            params = {
                'action': 'query',
                'titles': f"File:{filename}",
                'prop': 'imageinfo',
                'iiprop': 'url',
                'format': 'json'
            }
            
            response = requests.get(api_url, params=params, timeout=30)
            data = response.json()

            # Extract URL from API response
            pages = data.get('query', {}).get('pages', {})
            for page_id, page_data in pages.items():
                imageinfo = page_data.get('imageinfo', [{}])
                if imageinfo and 'url' in imageinfo[0]:
                    return imageinfo[0]['url'].split(".webp")[0] + ".webp"
                    
    except Exception as e:
        print(f"Error getting image URL from API: {e}")
    
    return None

if __name__ == "__main__":
    site_url = input("Enter the URL:").strip()
    download_html(site_url)
